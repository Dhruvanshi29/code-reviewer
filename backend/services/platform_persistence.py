from __future__ import annotations

from typing import Optional

from sqlalchemy import desc, or_, select
from sqlalchemy.orm import Session

from platform_entities import (
    AnalysisSnapshotRecord,
    AsyncJobRecord,
    KnowledgeGraphSnapshotRecord,
    PolicyEvaluationRecord,
    SemanticIndexRecord,
    SecurityScanRecord,
    WorkflowRunRecord,
    WorkflowStepRecord,
)
from platform_schemas import JobStatusResponse, WorkflowExecutionState, WorkflowResponse, WorkflowStep


def get_latest_snapshot(session: Session, repository_key: str) -> Optional[AnalysisSnapshotRecord]:
    statement = (
        select(AnalysisSnapshotRecord)
        .where(AnalysisSnapshotRecord.repository_key == repository_key)
        .order_by(desc(AnalysisSnapshotRecord.created_at))
        .limit(1)
    )
    return session.execute(statement).scalar_one_or_none()


def get_snapshot_by_key(session: Session, snapshot_key: str) -> Optional[AnalysisSnapshotRecord]:
    statement = select(AnalysisSnapshotRecord).where(AnalysisSnapshotRecord.snapshot_key == snapshot_key)
    return session.execute(statement).scalar_one_or_none()


def get_latest_knowledge_graph(session: Session, repository_key: str) -> Optional[KnowledgeGraphSnapshotRecord]:
    statement = (
        select(KnowledgeGraphSnapshotRecord)
        .where(KnowledgeGraphSnapshotRecord.repository_key == repository_key)
        .order_by(desc(KnowledgeGraphSnapshotRecord.created_at))
        .limit(1)
    )
    return session.execute(statement).scalar_one_or_none()


def save_knowledge_graph(
    session: Session,
    *,
    repository_key: str,
    repository_url: str,
    graph_payload: dict,
) -> KnowledgeGraphSnapshotRecord:
    record = KnowledgeGraphSnapshotRecord(
        repository_key=repository_key,
        repository_url=repository_url,
        node_count=len(graph_payload.get("nodes", [])),
        edge_count=len(graph_payload.get("edges", [])),
        graph_json=graph_payload,
    )
    session.add(record)
    session.flush()
    return record


def get_latest_semantic_index(session: Session, repository_key: str) -> Optional[SemanticIndexRecord]:
    statement = (
        select(SemanticIndexRecord)
        .where(SemanticIndexRecord.repository_key == repository_key)
        .order_by(desc(SemanticIndexRecord.created_at))
        .limit(1)
    )
    return session.execute(statement).scalar_one_or_none()


def save_semantic_index(
    session: Session,
    *,
    repository_key: str,
    graph_snapshot_id: str,
    index_payload: dict,
) -> SemanticIndexRecord:
    record = SemanticIndexRecord(
        repository_key=repository_key,
        graph_snapshot_id=graph_snapshot_id,
        document_count=len(index_payload.get("documents", [])),
        index_json=index_payload,
    )
    session.add(record)
    session.flush()
    return record


def save_snapshot(
    session: Session,
    *,
    repository_key: str,
    snapshot_key: str,
    file_hashes: dict,
    changed_files: list[str],
    git_diff_files: list[str],
    result: dict,
) -> AnalysisSnapshotRecord:
    existing = get_snapshot_by_key(session, snapshot_key)
    if existing is not None:
        return existing
    record = AnalysisSnapshotRecord(
        repository_key=repository_key,
        snapshot_key=snapshot_key,
        file_hashes=file_hashes,
        changed_files=changed_files,
        git_diff_files=git_diff_files,
        result=result,
    )
    session.add(record)
    session.flush()
    return record


def save_security_scan(session: Session, repository_key: str, response: dict) -> SecurityScanRecord:
    record = SecurityScanRecord(
        repository_key=repository_key,
        scan_type="security_overview",
        findings=response.get("findings", []),
        summary=response.get("overview", {}),
        metadata_json={
            "snapshot_key": response.get("snapshot_key"),
            "redaction_summary": response.get("redaction_summary", {}),
        },
    )
    session.add(record)
    session.flush()
    return record


def save_policy_results(session: Session, repository_key: str, policy_results: list[dict]) -> None:
    for result in policy_results:
        session.add(
            PolicyEvaluationRecord(
                repository_key=repository_key,
                policy_name=result["policy_name"],
                passed=result["passed"],
                violations=result["violations"],
                summary={"summary": result["summary"]},
            )
        )
    session.flush()


def create_job(session: Session, job_type: str, repository_key: str) -> AsyncJobRecord:
    record = AsyncJobRecord(job_type=job_type, repository_key=repository_key)
    session.add(record)
    session.flush()
    return record


def update_job(
    session: Session,
    job_id: str,
    *,
    status: Optional[str] = None,
    progress: Optional[float] = None,
    message: Optional[str] = None,
    result: Optional[dict] = None,
    error: Optional[str] = None,
) -> AsyncJobRecord:
    record = session.get(AsyncJobRecord, job_id)
    if record is None:
        raise ValueError(f"Job {job_id} not found")
    if status is not None:
        record.status = status
    if progress is not None:
        record.progress = progress
    if message is not None:
        record.message = message
    if result is not None:
        record.result = result
    if error is not None:
        record.error = error
    session.flush()
    return record


def serialize_job(record: AsyncJobRecord) -> JobStatusResponse:
    return JobStatusResponse(
        id=record.id,
        job_type=record.job_type,
        status=record.status,
        progress=record.progress,
        message=record.message,
        result=record.result or {},
        error=record.error or None,
        created_at=record.created_at,
        updated_at=record.updated_at,
    )


def create_workflow(session: Session, workflow_type: str, repository_key: str, context: dict, requires_approval: bool) -> WorkflowRunRecord:
    record = WorkflowRunRecord(
        workflow_type=workflow_type,
        repository_key=repository_key,
        context=context,
        requires_approval=requires_approval,
    )
    session.add(record)
    session.flush()
    return record


def add_workflow_step(session: Session, workflow_run_id: str, name: str, order_index: int, approval_required: bool = False, status: str = "pending", details: Optional[dict] = None) -> WorkflowStepRecord:
    record = WorkflowStepRecord(
        workflow_run_id=workflow_run_id,
        name=name,
        order_index=order_index,
        approval_required=approval_required,
        status=status,
        details=details or {},
    )
    session.add(record)
    session.flush()
    return record


def update_workflow(session: Session, workflow_id: str, *, status: Optional[str] = None, result: Optional[dict] = None, requires_approval: Optional[bool] = None) -> WorkflowRunRecord:
    record = session.get(WorkflowRunRecord, workflow_id)
    if record is None:
        raise ValueError(f"Workflow {workflow_id} not found")
    if status is not None:
        record.status = status
    if result is not None:
        record.result = result
    if requires_approval is not None:
        record.requires_approval = requires_approval
    session.flush()
    return record


def update_workflow_step(session: Session, step_id: str, *, status: Optional[str] = None, details: Optional[dict] = None) -> WorkflowStepRecord:
    record = session.get(WorkflowStepRecord, step_id)
    if record is None:
        raise ValueError(f"Workflow step {step_id} not found")
    if status is not None:
        record.status = status
    if details is not None:
        record.details = details
    session.flush()
    return record


def get_job(session: Session, job_id: str) -> Optional[AsyncJobRecord]:
    return session.get(AsyncJobRecord, job_id)


def get_workflow(session: Session, workflow_id: str) -> Optional[WorkflowRunRecord]:
    return session.get(WorkflowRunRecord, workflow_id)


def list_workflow_steps(session: Session, workflow_id: str) -> list[WorkflowStepRecord]:
    statement = (
        select(WorkflowStepRecord)
        .where(WorkflowStepRecord.workflow_run_id == workflow_id)
        .order_by(WorkflowStepRecord.order_index.asc())
    )
    return list(session.execute(statement).scalars())


def list_workflows(
    session: Session,
    limit: int = 20,
    *,
    workflow_type: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    repository_key: Optional[str] = None,
) -> list[WorkflowRunRecord]:
    statement = select(WorkflowRunRecord)
    if workflow_type:
        statement = statement.where(WorkflowRunRecord.workflow_type == workflow_type)
    if status:
        statement = statement.where(WorkflowRunRecord.status == status)
    if repository_key:
        statement = statement.where(WorkflowRunRecord.repository_key == repository_key)
    if search:
        like_query = f"%{search}%"
        statement = statement.where(
            or_(
                WorkflowRunRecord.id.ilike(like_query),
                WorkflowRunRecord.workflow_type.ilike(like_query),
                WorkflowRunRecord.status.ilike(like_query),
            )
        )
    statement = statement.order_by(WorkflowRunRecord.created_at.desc()).limit(limit)
    return list(session.execute(statement).scalars())


def serialize_workflow(record: WorkflowRunRecord, step_records: list[WorkflowStepRecord]) -> WorkflowResponse:
    current_step = next(
        (step for step in step_records if step.status in {"running", "waiting_approval", "pending"}),
        step_records[-1] if step_records else None,
    )
    steps = [
        WorkflowStep(
            id=step.id,
            name=step.name,
            order_index=step.order_index,
            status=step.status,
            approval_required=step.approval_required,
            details=step.details or {},
        )
        for step in step_records
    ]
    # The run's context carries the loaded source files; never hand those back.
    safe_context = {k: v for k, v in (record.context or {}).items() if k not in {"files", "patch"}}
    return WorkflowResponse(
        id=record.id,
        workflow_type=record.workflow_type,
        status=record.status,
        requires_approval=record.requires_approval,
        execution_state=WorkflowExecutionState(
            workflow_id=record.id,
            workflow_type=record.workflow_type,
            status=record.status,
            current_step_index=current_step.order_index if current_step else 0,
            requires_approval=record.requires_approval,
            context=safe_context,
        ),
        context=safe_context,
        result=record.result or {},
        steps=steps,
        created_at=record.created_at,
        updated_at=record.updated_at,
    )
