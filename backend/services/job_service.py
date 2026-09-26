from __future__ import annotations

import time
from concurrent.futures import ThreadPoolExecutor
from typing import Callable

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


def stream_job(job_id: str) -> StreamingResponse:
    # Cap the total lifetime of a stream so a stuck job cannot keep an SSE
    # connection (and its DB session churn) open indefinitely.
    MAX_STREAM_SECONDS = 60 * 60  # 1 hour
    HEARTBEAT_SECONDS = 15
    POLL_SECONDS = 0.5

    def event_stream():
        started = time.monotonic()
        last_payload = None
        last_heartbeat = started
        while True:
            if time.monotonic() - started > MAX_STREAM_SECONDS:
                yield "event: error\ndata: {\"message\":\"stream timeout\"}\n\n"
                break
            status = get_job_status(job_id)
            if status is None:
                yield "event: error\ndata: {\"message\":\"job not found\"}\n\n"
                break
            payload = status.model_dump_json()
            if payload != last_payload:
                yield f"data: {payload}\n\n"
                last_payload = payload
                last_heartbeat = time.monotonic()
            elif time.monotonic() - last_heartbeat > HEARTBEAT_SECONDS:
                # Keep intermediaries (proxies, LBs) from closing an idle SSE.
                yield ": keep-alive\n\n"
                last_heartbeat = time.monotonic()
            if status.status in {"completed", "failed"}:
                break
            time.sleep(POLL_SECONDS)
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")
