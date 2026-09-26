"""Opt-in request replay store — persists failing request payloads keyed by
`request_id` so support can rerun a customer's exact input for reproduction.

Enable with SAMPLED_ERROR_LOGGING=1 (or =2 to also capture successes at rate
1/N).
"""
from __future__ import annotations

import logging
import os
import random
from datetime import datetime, timezone
from typing import Any, Optional
from uuid import uuid4

from sqlalchemy import JSON, DateTime, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from platform_db import Base, session_scope
from services.security_foundation import redact_sensitive_content

logger = logging.getLogger("codespectra.replay")

_SENSITIVE_KEYS = ("password", "passwd", "secret", "token", "api_key", "apikey", "authorization")


def _sanitize_payload(value: Any) -> Any:
    """Recursively redact credentials before a replay leaves request memory."""
    if isinstance(value, dict):
        sanitized: dict[str, Any] = {}
        for key, item in value.items():
            key_text = str(key)
            if any(marker in key_text.lower() for marker in _SENSITIVE_KEYS):
                sanitized[key_text] = "[REDACTED]"
            else:
                sanitized[key_text] = _sanitize_payload(item)
        return sanitized
    if isinstance(value, list):
        return [_sanitize_payload(item) for item in value]
    if isinstance(value, str):
        return redact_sensitive_content(value[:200_000]).content
    return value


SAMPLE_ERRORS = os.getenv("SAMPLED_ERROR_LOGGING", "0") in ("1", "true", "yes")
SAMPLE_SUCCESS_RATE = int(os.getenv("SAMPLED_SUCCESS_RATE", "0"))  # 0 disables; e.g. 100 = 1%


def _uuid() -> str:
    return str(uuid4())


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class RequestReplayRecord(Base):
    __tablename__ = "request_replays"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    request_id: Mapped[str] = mapped_column(String(64), index=True)
    route: Mapped[str] = mapped_column(String(255), default="")
    method: Mapped[str] = mapped_column(String(16), default="POST")
    payload: Mapped[dict] = mapped_column(JSON, default=dict)
    outcome: Mapped[str] = mapped_column(String(32), default="error", index=True)
    status_code: Mapped[int] = mapped_column(default=500)
    error: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, index=True)


def should_record(outcome: str) -> bool:
    if outcome == "error":
        return SAMPLE_ERRORS
    if outcome == "success" and SAMPLE_SUCCESS_RATE > 0:
        return random.randint(1, SAMPLE_SUCCESS_RATE) == 1
    return False


def record_replay(
    *,
    request_id: str,
    route: str,
    payload: dict[str, Any],
    outcome: str = "error",
    status_code: int = 500,
    error: str = "",
    method: str = "POST",
) -> None:
    if not should_record(outcome):
        return
    try:
        with session_scope() as session:
            session.add(
                RequestReplayRecord(
                    request_id=request_id[:64],
                    route=route[:255],
                    method=method[:16],
                    payload=_sanitize_payload(payload),
                    outcome=outcome[:32],
                    status_code=status_code,
                    error=(error or "")[:4000],
                )
            )
    except Exception:
        logger.warning("failed to persist request replay", exc_info=True)


def get_replay(request_id: str) -> Optional[dict[str, Any]]:
    try:
        with session_scope() as session:
            row = (
                session.query(RequestReplayRecord)
                .filter(RequestReplayRecord.request_id == request_id)
                .order_by(RequestReplayRecord.created_at.desc())
                .first()
            )
            if row is None:
                return None
            return {
                "id": row.id,
                "request_id": row.request_id,
                "route": row.route,
                "method": row.method,
                "outcome": row.outcome,
                "status_code": row.status_code,
                "payload": row.payload,
                "error": row.error,
                "created_at": row.created_at.isoformat(),
            }
    except Exception:
        logger.warning("failed to fetch request replay", exc_info=True)
        return None
