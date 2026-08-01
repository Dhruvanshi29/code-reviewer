from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import Boolean, DateTime, Float, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from platform_db import Base


def _uuid() -> str:
    return str(uuid4())


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class SecurityScanRecord(Base):
    __tablename__ = "security_scan_results"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    repository_key: Mapped[str] = mapped_column(String(255), index=True, default="default")
    scan_type: Mapped[str] = mapped_column(String(100), index=True)
    status: Mapped[str] = mapped_column(String(50), default="completed")
    findings: Mapped[list] = mapped_column(JSON, default=list)
    summary: Mapped[dict] = mapped_column(JSON, default=dict)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, index=True)


class PolicyEvaluationRecord(Base):
    __tablename__ = "policy_results"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    repository_key: Mapped[str] = mapped_column(String(255), index=True, default="default")
    policy_name: Mapped[str] = mapped_column(String(255), index=True)
    passed: Mapped[bool] = mapped_column(Boolean, default=False)
    violations: Mapped[list] = mapped_column(JSON, default=list)
    summary: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, index=True)


class AnalysisSnapshotRecord(Base):
    __tablename__ = "analysis_snapshots"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    repository_key: Mapped[str] = mapped_column(String(255), index=True)
    snapshot_key: Mapped[str] = mapped_column(String(128), unique=True, index=True)
    file_hashes: Mapped[dict] = mapped_column(JSON, default=dict)
    changed_files: Mapped[list] = mapped_column(JSON, default=list)
    git_diff_files: Mapped[list] = mapped_column(JSON, default=list)
    result: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, index=True)


class AsyncJobRecord(Base):
    __tablename__ = "async_jobs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    job_type: Mapped[str] = mapped_column(String(100), index=True)
    status: Mapped[str] = mapped_column(String(50), index=True, default="queued")
    repository_key: Mapped[str] = mapped_column(String(255), default="default", index=True)
    progress: Mapped[float] = mapped_column(Float, default=0.0)
    message: Mapped[str] = mapped_column(Text, default="")
    result: Mapped[dict] = mapped_column(JSON, default=dict)
    error: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, onupdate=_utcnow)


class WorkflowRunRecord(Base):
    __tablename__ = "workflow_runs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    workflow_type: Mapped[str] = mapped_column(String(100), index=True)
    status: Mapped[str] = mapped_column(String(50), index=True, default="queued")
    repository_key: Mapped[str] = mapped_column(String(255), default="default", index=True)
    requires_approval: Mapped[bool] = mapped_column(Boolean, default=False)
    context: Mapped[dict] = mapped_column(JSON, default=dict)
    result: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, onupdate=_utcnow)


class WorkflowStepRecord(Base):
    __tablename__ = "workflow_steps"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    workflow_run_id: Mapped[str] = mapped_column(String(36), index=True)
    name: Mapped[str] = mapped_column(String(255))
    order_index: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(50), default="pending")
    details: Mapped[dict] = mapped_column(JSON, default=dict)
    approval_required: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, onupdate=_utcnow)


class KnowledgeGraphSnapshotRecord(Base):
    __tablename__ = "knowledge_graph_snapshots"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    repository_key: Mapped[str] = mapped_column(String(255), index=True)
    repository_url: Mapped[str] = mapped_column(String(1024), default="")
    node_count: Mapped[int] = mapped_column(Integer, default=0)
    edge_count: Mapped[int] = mapped_column(Integer, default=0)
    graph_json: Mapped[dict] = mapped_column("graph", JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, index=True)


class SemanticIndexRecord(Base):
    __tablename__ = "semantic_search_indexes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    repository_key: Mapped[str] = mapped_column(String(255), index=True)
    graph_snapshot_id: Mapped[str] = mapped_column(String(36), index=True)
    document_count: Mapped[int] = mapped_column(Integer, default=0)
    index_json: Mapped[dict] = mapped_column("index", JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, index=True)


class RepositoryScanRecord(Base):
    __tablename__ = "repository_scans"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    repository_key: Mapped[str] = mapped_column(String(255), index=True)
    scan_type: Mapped[str] = mapped_column(String(100), default="bug_intelligence")
    status: Mapped[str] = mapped_column(String(50), default="completed")
    result: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, index=True)


class BugReportRecord(Base):
    __tablename__ = "bug_reports"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    repository_key: Mapped[str] = mapped_column(String(255), index=True)
    file_name: Mapped[str] = mapped_column(String(255))
    issue_type: Mapped[str] = mapped_column(String(100))
    severity: Mapped[str] = mapped_column(String(50))
    risk_score: Mapped[int] = mapped_column(Integer)
    details: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, index=True)


class RiskScoreRecord(Base):
    __tablename__ = "risk_scores"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    repository_key: Mapped[str] = mapped_column(String(255), index=True)
    file_name: Mapped[str] = mapped_column(String(255))
    risk_score: Mapped[int] = mapped_column(Integer)
    risk_level: Mapped[str] = mapped_column(String(50))
    confidence: Mapped[int] = mapped_column(Integer)
    metrics: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, index=True)


class CrossFileFindingRecord(Base):
    __tablename__ = "cross_file_findings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    repository_key: Mapped[str] = mapped_column(String(255), index=True)
    issue_id: Mapped[str] = mapped_column(String(100))
    issue_type: Mapped[str] = mapped_column(String(100))
    severity: Mapped[str] = mapped_column(String(50))
    files_involved: Mapped[list] = mapped_column(JSON, default=list)
    details: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, index=True)


class RootCauseRecord(Base):
    __tablename__ = "root_cause_reports"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    repository_key: Mapped[str] = mapped_column(String(255), index=True)
    issue: Mapped[str] = mapped_column(Text)
    root_cause: Mapped[str] = mapped_column(Text)
    affected_files: Mapped[list] = mapped_column(JSON, default=list)
    recommended_fix: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, index=True)


class HealthReportRecord(Base):
    __tablename__ = "health_reports"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    repository_key: Mapped[str] = mapped_column(String(255), index=True)
    scan_type: Mapped[str] = mapped_column(String(100))
    scores: Mapped[dict] = mapped_column(JSON, default=dict)
    overall_score: Mapped[float] = mapped_column(Float)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow, index=True)
