from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any, Optional
from uuid import uuid4

from sqlalchemy import DateTime, Float, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from platform_db import Base, session_scope

logger = logging.getLogger("codespectra.audit")


def _uuid() -> str:
    return str(uuid4())


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class AuditLogRecord(Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    actor_subject: Mapped[str] = mapped_column(String(255), index=True, default="anonymous")
    actor_scheme: Mapped[str] = mapped_column(String(64), default="anonymous")
    action: Mapped[str] = mapped_column(String(128), index=True)
    resource_type: Mapped[str] = mapped_column(String(64), default="")
    resource_id: Mapped[str] = mapped_column(String(255), index=True, default="")
    outcome: Mapped[str] = mapped_column(String(32), default="success")
    detail: Mapped[dict] = mapped_column(JSON, default=dict)
    error: Mapped[str] = mapped_column(Text, default="")
    request_id: Mapped[str] = mapped_column(String(64), default="")
    prompt_tokens: Mapped[int] = mapped_column(Integer, default=0)
    completion_tokens: Mapped[int] = mapped_column(Integer, default=0)
    cost_usd: Mapped[float] = mapped_column(Float, default=0.0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, index=True)


def record_audit(
    *,
    action: str,
    actor_subject: str = "anonymous",
    actor_scheme: str = "anonymous",
    resource_type: str = "",
    resource_id: str = "",
    outcome: str = "success",
    detail: Optional[dict[str, Any]] = None,
    error: str = "",
    request_id: str = "",
    prompt_tokens: int = 0,
    completion_tokens: int = 0,
    cost_usd: float = 0.0,
) -> None:
    """Best-effort audit write. Failures are logged but never propagated so an
    audit-log outage never fails a user request."""
    try:
        with session_scope() as session:
            session.add(
                AuditLogRecord(
                    actor_subject=actor_subject[:255],
                    actor_scheme=actor_scheme[:64],
                    action=action[:128],
                    resource_type=resource_type[:64],
                    resource_id=resource_id[:255],
                    outcome=outcome[:32],
                    detail=detail or {},
                    error=(error or "")[:2000],
                    request_id=request_id[:64],
                    prompt_tokens=int(prompt_tokens or 0),
                    completion_tokens=int(completion_tokens or 0),
                    cost_usd=float(cost_usd or 0.0),
                )
            )
    except Exception:
        logger.warning("Failed to write audit log for action=%s", action, exc_info=True)


def query_audit(
    *,
    limit: int = 50,
    offset: int = 0,
    action: Optional[str] = None,
    actor_subject: Optional[str] = None,
    outcome: Optional[str] = None,
) -> list[dict[str, Any]]:
    """Read-side helper used by the admin viewer."""
    try:
        with session_scope() as session:
            query = session.query(AuditLogRecord)
            if action:
                query = query.filter(AuditLogRecord.action == action)
            if actor_subject:
                query = query.filter(AuditLogRecord.actor_subject == actor_subject)
            if outcome:
                query = query.filter(AuditLogRecord.outcome == outcome)
            rows = (
                query.order_by(AuditLogRecord.created_at.desc())
                .offset(offset)
                .limit(limit)
                .all()
            )
            return [
                {
                    "id": r.id,
                    "actor_subject": r.actor_subject,
                    "actor_scheme": r.actor_scheme,
                    "action": r.action,
                    "resource_type": r.resource_type,
                    "resource_id": r.resource_id,
                    "outcome": r.outcome,
                    "detail": r.detail,
                    "request_id": r.request_id,
                    "prompt_tokens": r.prompt_tokens,
                    "completion_tokens": r.completion_tokens,
                    "cost_usd": r.cost_usd,
                    "created_at": r.created_at.isoformat(),
                }
                for r in rows
            ]
    except Exception:
        logger.exception("failed to query audit logs")
        return []


def cost_summary(days: int = 30) -> dict[str, Any]:
    """Aggregate spend + top spenders over the last N days."""
    from datetime import timedelta
    from sqlalchemy import func

    since = _utcnow() - timedelta(days=max(1, days))
    try:
        with session_scope() as session:
            total = (
                session.query(func.coalesce(func.sum(AuditLogRecord.cost_usd), 0.0))
                .filter(AuditLogRecord.created_at >= since)
                .scalar()
            )
            by_actor = (
                session.query(
                    AuditLogRecord.actor_subject,
                    func.sum(AuditLogRecord.cost_usd).label("total"),
                    func.count().label("calls"),
                )
                .filter(AuditLogRecord.created_at >= since)
                .group_by(AuditLogRecord.actor_subject)
                .order_by(func.sum(AuditLogRecord.cost_usd).desc())
                .limit(10)
                .all()
            )
            return {
                "days": days,
                "total_usd": round(float(total or 0.0), 4),
                "top_actors": [
                    {
                        "actor_subject": row.actor_subject,
                        "total_usd": round(float(row.total or 0.0), 4),
                        "calls": int(row.calls),
                    }
                    for row in by_actor
                ],
            }
    except Exception:
        logger.exception("failed to compute cost summary")
        return {"days": days, "total_usd": 0.0, "top_actors": []}
