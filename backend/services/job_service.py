from __future__ import annotations

import json
import time
from concurrent.futures import ThreadPoolExecutor
from typing import Callable

from fastapi.responses import StreamingResponse

from platform_db import session_scope
from services.platform_persistence import create_job, get_job, serialize_job, update_job


executor = ThreadPoolExecutor(max_workers=4)


def submit_job(job_type: str, repository_key: str, task: Callable[[str], dict]) -> str:
    with session_scope() as session:
        record = create_job(session, job_type, repository_key)
        job_id = record.id

    def runner() -> None:
        with session_scope() as session:
            update_job(session, job_id, status="running", progress=0.1, message="Job started")
        try:
            result = task(job_id)
            with session_scope() as session:
                update_job(session, job_id, status="completed", progress=1.0, message="Job completed", result=result)
        except Exception as exc:
            with session_scope() as session:
                update_job(session, job_id, status="failed", progress=1.0, message="Job failed", error=str(exc))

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
    def event_stream():
        last_payload = None
        while True:
            status = get_job_status(job_id)
            if status is None:
                yield "event: error\ndata: {\"message\":\"job not found\"}\n\n"
                break
            payload = status.model_dump_json()
            if payload != last_payload:
                yield f"data: {payload}\n\n"
                last_payload = payload
            if status.status in {"completed", "failed"}:
                break
            time.sleep(0.5)
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")
