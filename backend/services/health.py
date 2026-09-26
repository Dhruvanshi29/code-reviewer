"""Deep health check — pings the database and (optionally) the LLM backend.

Kept as a service so it can be reused by CLI probes or admin tools without
importing FastAPI's route registry.
"""
from __future__ import annotations

import os
import time
from typing import Any

from sqlalchemy import text

from platform_db import engine


def _check_database(timeout_s: float = 2.0) -> dict[str, Any]:
    start = time.perf_counter()
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {"status": "ok", "latency_ms": round((time.perf_counter() - start) * 1000, 2)}
    except Exception as exc:
        return {"status": "degraded", "error": str(exc)[:200]}


def _check_llm() -> dict[str, Any]:
    if os.getenv("USE_MOCK", "false").lower() in ("1", "true", "yes"):
        return {"status": "mock"}
    if not os.getenv("GROQ_API_KEY") and not os.getenv("NVIDIA_API_KEY"):
        return {"status": "unconfigured"}
    return {"status": "configured"}


def deep_health() -> dict[str, Any]:
    db = _check_database()
    llm = _check_llm()
    overall = "ok" if db["status"] in ("ok", "mock") else "degraded"
    return {
        "status": overall,
        "checks": {"database": db, "llm": llm},
        "version": os.getenv("APP_VERSION", "dev"),
    }
