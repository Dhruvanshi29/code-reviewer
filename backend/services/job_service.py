from __future__ import annotations

import asyncio
import json
import time
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Callable

from fastapi.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse

from platform_db import session_scope
from services.platform_persistence import create_job, get_job, serialize_job, update_job
from services.webhook_service import emit_event


executor = ThreadPoolExecutor(max_workers=4)


def submit_job(job_type: str, repository_key: str, task: Callable[[str], dict]) -> str:
    with session_scope() as session:
        record = create_job(session, job_type, repository_key)
        job_id = record.id

    def runner() -> None:
        with session_scope() as session:
            update_job(session, job_id, status="running", progress=0.1, message="Job started")
        emit_event("job.started", {"job_id": job_id, "job_type": job_type, "repository_key": repository_key}, resource_id=job_id)
        try:
            result = task(job_id)
            with session_scope() as session:
                update_job(session, job_id, status="completed", progress=1.0, message="Job completed", result=result)
            emit_event("job.completed", {"job_id": job_id, "job_type": job_type, "repository_key": repository_key, "result": result}, resource_id=job_id)
        except Exception as exc:
            with session_scope() as session:
                update_job(session, job_id, status="failed", progress=1.0, message="Job failed", error=str(exc))
            emit_event("job.failed", {"job_id": job_id, "job_type": job_type, "repository_key": repository_key, "error": str(exc)}, resource_id=job_id)

    executor.submit(runner)
    return job_id


def set_job_progress(job_id: str, progress: float, message: str) -> None:
    with session_scope() as session:
        update_job(session, job_id, progress=progress, message=message, status="running")


def get_job_status(job_id: str):
    with session_scope() as session:
        record = get_job(session, job_id)
        if record is None:
            return None
        return serialize_job(record)


def stream_updates(fetch: Callable[[], Any], finished: set[str], missing: str) -> StreamingResponse:
    """Send `fetch()` to the browser each time it changes, until it finishes.

    Async, so an open stream waits without holding one of the server's few
    worker threads. Otherwise a few dozen idle streams block every request.
    """
    MAX_STREAM_SECONDS = 60 * 60
    HEARTBEAT_SECONDS = 15
    POLL_SECONDS = 0.5

    async def event_stream():
        started = last_sent = time.monotonic()
        last_payload = None
        while True:
            if time.monotonic() - started > MAX_STREAM_SECONDS:
                yield "event: error\ndata: {\"message\":\"stream timeout\"}\n\n"
                break
            state = await run_in_threadpool(fetch)
            if state is None:
                yield f"event: error\ndata: {json.dumps({'message': missing})}\n\n"
                break
            payload = state.model_dump_json()
            if payload != last_payload:
                yield f"data: {payload}\n\n"
                last_payload = payload
                last_sent = time.monotonic()
            elif time.monotonic() - last_sent > HEARTBEAT_SECONDS:
                # Keep intermediaries (proxies, LBs) from closing an idle SSE.
                yield ": keep-alive\n\n"
                last_sent = time.monotonic()
            if state.status in finished:
                break
            await asyncio.sleep(POLL_SECONDS)
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


def stream_job(job_id: str) -> StreamingResponse:
    return stream_updates(lambda: get_job_status(job_id), {"completed", "failed"}, "job not found")
