import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from main import app
from platform_db import Base, session_scope
from platform_entities import WorkflowRunRecord, WorkflowStepRecord
from services.retention import RETENTION_DAYS, delete_expired


def _save_run(run_id: str, age: timedelta) -> None:
    created = datetime.now(timezone.utc) - age
    with session_scope() as session:
        session.add(WorkflowRunRecord(id=run_id, workflow_type="pr_review_swarm", context={"files": ["secret code"]}, created_at=created))
        session.add(WorkflowStepRecord(workflow_run_id=run_id, name="Read", order_index=0, created_at=created))


def _runs() -> set[str]:
    with session_scope() as session:
        return set(session.scalars(select(WorkflowRunRecord.id)))


def test_only_expired_data_is_deleted():
    _save_run("old", timedelta(days=RETENTION_DAYS, hours=1))
    _save_run("recent", timedelta(days=RETENTION_DAYS) - timedelta(hours=1))

    assert delete_expired() == 2  # the old run and its step
    assert _runs() == {"recent"}
    with session_scope() as session:
        assert session.scalar(select(func.count()).select_from(WorkflowStepRecord)) == 1
    assert delete_expired() == 0


def test_expired_data_is_deleted_when_the_server_starts():
    _save_run("old", timedelta(days=RETENTION_DAYS + 1))
    with TestClient(app):
        deadline = time.monotonic() + 10
        while _runs() and time.monotonic() < deadline:
            time.sleep(0.05)
    assert _runs() == set()


def test_every_table_has_a_date_to_delete_by():
    for name, table in Base.metadata.tables.items():
        assert "created_at" in table.c, name


def test_policy_and_server_agree_on_the_limit():
    page = Path(__file__).resolve().parents[2] / "frontend/src/pages/LegalPage.tsx"
    assert f"after {RETENTION_DAYS} days" in page.read_text(encoding="utf-8")
