"""Deletes stored data once it is older than the privacy policy allows."""
from __future__ import annotations

import asyncio
import logging
import os
from datetime import datetime, timedelta, timezone

from fastapi.concurrency import run_in_threadpool
from sqlalchemy import delete

from platform_db import Base, session_scope

logger = logging.getLogger("codespectra.retention")

# The privacy policy promises 30 days. Change both together.
RETENTION_DAYS = max(1, int(os.getenv("DATA_RETENTION_DAYS", "30")))
CHECK_EVERY_SECONDS = 60 * 60


def delete_expired() -> int:
    """Delete every stored row past the limit, in all tables. Returns the count."""
    cutoff = datetime.now(timezone.utc) - timedelta(days=RETENTION_DAYS)
    deleted = 0
    with session_scope() as session:
        # Every table, so a new one cannot be forgotten.
        for table in Base.metadata.sorted_tables:
            deleted += session.execute(delete(table).where(table.c.created_at < cutoff)).rowcount
    if deleted:
        logger.info("deleted %s rows older than %s days", deleted, RETENTION_DAYS)
    return deleted


async def delete_expired_forever() -> None:
    """Run at startup, then hourly: a free host sleeps, so a daily job could never run."""
    while True:
        try:
            await run_in_threadpool(delete_expired)
        except Exception:
            logger.exception("deleting expired data failed; trying again in an hour")
        await asyncio.sleep(CHECK_EVERY_SECONDS)
