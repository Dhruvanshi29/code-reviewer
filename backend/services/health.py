"""Deep health check — pings the database and (optionally) the LLM backend.

Kept as a service so it can be reused by CLI probes or admin tools without
importing FastAPI's route registry.
"""
from __future__ import annotations

import logging
import os
import time
from typing import Any

from sqlalchemy import text

from platform_db import USING_FALLBACK, engine
from services.groq_config import llm_status

logger = logging.getLogger("codespectra.health")


def _check_database(timeout_s: float = 2.0) -> dict[str, Any]:
    start = time.perf_counter()
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        if USING_FALLBACK:
            return {"status": "degraded", "error": "DATABASE_URL is unreachable. Using temporary storage that is cleared on restart."}
        return {"status": "ok", "latency_ms": round((time.perf_counter() - start) * 1000, 2)}
    except Exception:
        # The page is public, so connection details go to the log only.
        logger.exception("database health check failed")
        return {"status": "degraded", "error": "The database is unreachable. See the server log."}


def _check_llm() -> dict[str, Any]:
    return llm_status()


def deep_health() -> dict[str, Any]:
    db = _check_database()
    llm = _check_llm()
    overall = "ok" if db["status"] in ("ok", "mock") else "degraded"
    return {
        "status": overall,
        "checks": {"database": db, "llm": llm},
        "version": os.getenv("APP_VERSION", "dev"),
    }
