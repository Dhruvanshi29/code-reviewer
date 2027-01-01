from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from platform_db import get_db, session_scope
from platform_schemas import (
    AnalysisChangeSet,
    AnalysisRequest,
    FindingsListResponse,
    JobStatusResponse,
    KnowledgeGraphBuildRequest,
    KnowledgeGraphResponse,
    PolicyEvaluationResult,
    SBOMExportResponse,
    SemanticSearchRequest,
    SemanticSearchResponse,
    SecurityScanRequest,
    SecurityScanResponse,
    WorkflowApprovalRequest,
    WorkflowListResponse,
    WorkflowRerunRequest,
    WorkflowResponse,
    WorkflowStartRequest,
)
from services.analysis_runtime import build_analysis_diff
from services.audit_log import record_audit
from services.auth import Principal, get_principal
from services.job_service import get_job_status, set_job_progress, stream_job, submit_job
from services.knowledge_graph import build_repository_knowledge_graph
from services.platform_persistence import (
    get_latest_knowledge_graph,
    get_latest_semantic_index,
    get_latest_snapshot,
    get_snapshot_by_key,
    get_workflow,
    list_workflows,
    save_policy_results,
    save_knowledge_graph,
    save_security_scan,
    save_semantic_index,
    save_snapshot,
)
from services.semantic_repo_search import build_semantic_index, search_semantic_index
from services.security_command_center import generate_sbom, run_security_scan
from services.workflow_engine import approve_workflow, get_workflow_response, rerun_workflow, start_workflow, stream_workflow


router = APIRouter(prefix="/platform", tags=["Platform"])


def _run_scan_pipeline(request: SecurityScanRequest, session: Session) -> SecurityScanResponse:
    previous = get_latest_snapshot(session, request.repository_key)
    diff = build_analysis_diff(request.files, previous.file_hashes if previous else None, request.base_ref)
    cached_snapshot = get_snapshot_by_key(session, diff.snapshot_key)
    if cached_snapshot is not None:
        payload = SecurityScanResponse.model_validate(cached_snapshot.result)
        payload.overview.cached = True
        return payload

    response = run_security_scan(
        request.repository_key,
        request.files,
        request.scan_types,
        diff.changed_files,
        False,
        request.policies,
    )
    response.snapshot_key = diff.snapshot_key
    save_snapshot(
        session,
        repository_key=request.repository_key,
        snapshot_key=diff.snapshot_key,
        file_hashes=diff.file_hashes,
        changed_files=diff.changed_files,
        git_diff_files=diff.git_diff_files,
        result=response.model_dump(mode="json"),
    )
    save_security_scan(session, request.repository_key, response.model_dump(mode="json"))
    save_policy_results(session, request.repository_key, [policy.model_dump(mode="json") for policy in response.policy_results])
    return response


def _build_graph_and_index(request: KnowledgeGraphBuildRequest, session: Session) -> tuple[KnowledgeGraphResponse, str, dict]:
    graph = build_repository_knowledge_graph(request.repository_key, request.repository_url, request.files)
    graph_record = save_knowledge_graph(
        session,
        repository_key=request.repository_key,
        repository_url=request.repository_url or "",
        graph_payload=graph.model_dump(mode="json"),
    )
    graph.snapshot_id = graph_record.id
    index_payload = build_semantic_index(graph)
    index_record = save_semantic_index(
        session,
        repository_key=request.repository_key,
        graph_snapshot_id=graph_record.id,
        index_payload=index_payload,
    )
    return graph, index_record.id, index_payload


@router.post("/security/scan", response_model=SecurityScanResponse | JobStatusResponse)
def security_scan(request: SecurityScanRequest, session: Session = Depends(get_db)):
    if request.async_run:
        job_id = submit_job(
            "security_scan",
            request.repository_key,
            lambda running_job_id: _background_scan(job_id=running_job_id, request=request),
        )
        status = get_job_status(job_id)
        if status is None:
            raise HTTPException(status_code=500, detail="Failed to create security scan job")
        return JSONResponse(status_code=202, content=status.model_dump(mode="json"))
    return _run_scan_pipeline(request, session)


def _background_scan(job_id: str, request: SecurityScanRequest) -> dict:
    from platform_db import session_scope

    set_job_progress(job_id, 0.2, "Computing incremental diff")
    with session_scope() as session:
        response = _run_scan_pipeline(request, session)
    set_job_progress(job_id, 0.9, "Finalizing security scan")
    return response.model_dump(mode="json")


@router.post("/analysis/submit", response_model=JobStatusResponse, status_code=202)
def submit_analysis(request: AnalysisRequest):
    def task(job_id: str) -> dict:
        set_job_progress(job_id, 0.2, "Preparing analysis inputs")
        from platform_db import session_scope

        with session_scope() as session:
            scan_request = SecurityScanRequest(
                repository_key=request.repository_key,
                files=request.files,
                base_ref=request.base_ref,
                scan_types=request.scan_types or ["secret", "dependency", "sbom", "license", "iac", "container", "prompt_injection"],
                policies=request.policies,
            )
            response = _run_scan_pipeline(scan_request, session)
        set_job_progress(job_id, 0.95, "Persisting snapshot")
        return {
            "analysis_type": request.analysis_type,
            "changes": build_analysis_diff(request.files, base_ref=request.base_ref).__dict__,
            "scan": response.model_dump(mode="json"),
        }

    job_id = submit_job("analysis", request.repository_key, task)
    status = get_job_status(job_id)
    if status is None:
        raise HTTPException(status_code=500, detail="Failed to create analysis job")
    return status


@router.post("/analysis/changes", response_model=AnalysisChangeSet)
def get_analysis_changes(request: AnalysisRequest, session: Session = Depends(get_db)):
    snapshot = get_latest_snapshot(session, request.repository_key)
    previous_hashes = snapshot.file_hashes if snapshot else {}
    diff = build_analysis_diff(request.files, previous_hashes, request.base_ref)
    return AnalysisChangeSet(
        changed_files=diff.changed_files,
        unchanged_files=diff.unchanged_files,
        git_diff_files=diff.git_diff_files,
        snapshot_key=diff.snapshot_key,
    )


@router.get("/jobs/{job_id}", response_model=JobStatusResponse)
def get_job(job_id: str):
    status = get_job_status(job_id)
    if status is None:
        raise HTTPException(status_code=404, detail="Job not found")
    return status


@router.get("/jobs/{job_id}/stream")
def stream_job_status(job_id: str):
    return stream_job(job_id)


@router.post("/security/policies/evaluate", response_model=list[PolicyEvaluationResult])
def evaluate_security_policies(request: SecurityScanRequest):
    response = run_security_scan(
        request.repository_key,
        request.files,
        request.scan_types,
        changed_files=[],
        cached=False,
        policies=request.policies,
    )
    return response.policy_results


@router.post("/security/overview", response_model=SecurityScanResponse)
def security_overview(request: SecurityScanRequest, session: Session = Depends(get_db)):
    return _run_scan_pipeline(request, session)


@router.post("/security/findings", response_model=FindingsListResponse)
def security_findings(request: SecurityScanRequest, session: Session = Depends(get_db)):
    response = _run_scan_pipeline(request, session)
    return FindingsListResponse(findings=response.findings)


@router.post("/security/sbom", response_model=SBOMExportResponse)
def export_sbom(request: SecurityScanRequest):
    return generate_sbom(request.files, request.repository_key)


@router.post("/knowledge-graph/build", response_model=KnowledgeGraphResponse)
def build_knowledge_graph(request: KnowledgeGraphBuildRequest, session: Session = Depends(get_db)):
    graph, _index_id, _index_payload = _build_graph_and_index(request, session)
    return graph


@router.get("/knowledge-graph", response_model=KnowledgeGraphResponse)
def get_knowledge_graph(repository_key: str, session: Session = Depends(get_db)):
    record = get_latest_knowledge_graph(session, repository_key)
    if record is None:
        raise HTTPException(status_code=404, detail="Knowledge graph not found")
    payload = KnowledgeGraphResponse.model_validate(record.graph_json)
    payload.snapshot_id = record.id
    return payload


@router.post("/repo-search", response_model=SemanticSearchResponse)
def semantic_repo_search(request: SemanticSearchRequest, session: Session = Depends(get_db)):
    if request.files:
        graph, index_id, index_payload = _build_graph_and_index(
            KnowledgeGraphBuildRequest(
                repository_key=request.repository_key,
                repository_url=request.repository_url,
                files=request.files,
            ),
            session,
        )
        return search_semantic_index(
            repository_key=request.repository_key,
            query=request.query,
            graph=graph,
            index_payload=index_payload,
            index_id=index_id,
            top_k=request.top_k,
        )

    graph_record = get_latest_knowledge_graph(session, request.repository_key)
    index_record = get_latest_semantic_index(session, request.repository_key)
    if graph_record is None or index_record is None:
        raise HTTPException(status_code=404, detail="Knowledge graph or semantic index not found")
    graph = KnowledgeGraphResponse.model_validate(graph_record.graph_json)
    graph.snapshot_id = graph_record.id
    return search_semantic_index(
        repository_key=request.repository_key,
        query=request.query,
        graph=graph,
        index_payload=index_record.index_json,
        index_id=index_record.id,
        top_k=request.top_k,
    )


@router.post("/workflows/start", response_model=WorkflowResponse, status_code=202)
def workflows_start(request: WorkflowStartRequest):
    workflow_id = start_workflow(
        request.workflow_type,
        request.repository_key,
        request.files,
        request.context,
        request.async_run,
    )
    response = get_workflow_response(workflow_id)
    if response is None:
        raise HTTPException(status_code=500, detail="Failed to create workflow")
    return response


def owned_workflow(workflow_id: str, repository_key: str = Query(...)) -> str:
    """A run's id is in its page address, so the id alone must not open it."""
    with session_scope() as session:
        workflow = get_workflow(session, workflow_id)
        if workflow is None or workflow.repository_key != repository_key:
            raise HTTPException(status_code=404, detail="Workflow not found")
    return workflow_id


@router.get("/workflows/{workflow_id}", response_model=WorkflowResponse)
def workflows_get(workflow_id: str = Depends(owned_workflow)):
    response = get_workflow_response(workflow_id)
    if response is None:
        raise HTTPException(status_code=404, detail="Workflow not found")
    return response


@router.get("/workflows", response_model=WorkflowListResponse, summary="List workflow runs (paginated)")
def workflows_list(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    workflow_type: str | None = None,
    status: str | None = None,
    search: str | None = None,
    repository_key: str | None = None,
    session: Session = Depends(get_db),
):
    # Without a key every visitor would see every visitor's runs, so scope to it.
    if not repository_key:
        return WorkflowListResponse(workflows=[])
    records = list_workflows(
        session,
        limit=limit + offset,
        workflow_type=workflow_type,
        status=status,
        search=search,
        repository_key=repository_key,
    )
    records = records[offset : offset + limit]
    workflows = [get_workflow_response(record.id) for record in records]
    return WorkflowListResponse(workflows=[workflow for workflow in workflows if workflow is not None])


@router.get("/workflows/{workflow_id}/stream")
def workflows_stream(workflow_id: str = Depends(owned_workflow)):
    return stream_workflow(workflow_id)


@router.post("/workflows/{workflow_id}/approve", response_model=WorkflowResponse, summary="Approve or reject a workflow")
def workflows_approve(
    request: WorkflowApprovalRequest,
    workflow_id: str = Depends(owned_workflow),
    principal: Principal = Depends(get_principal),
):
    approve_workflow(workflow_id, request.approved, request.approver, request.comment)
    response = get_workflow_response(workflow_id)
    if response is None:
        raise HTTPException(status_code=404, detail="Workflow not found")
    record_audit(
        action="workflow.approve" if request.approved else "workflow.reject",
        actor_subject=principal.subject,
        actor_scheme=principal.scheme,
        resource_type="workflow",
        resource_id=workflow_id,
        detail={"approver": request.approver, "comment": request.comment},
    )
    return response


@router.post("/workflows/{workflow_id}/retry", response_model=WorkflowResponse, status_code=202)
def workflows_retry(request: WorkflowRerunRequest, workflow_id: str = Depends(owned_workflow)):
    try:
        new_workflow_id = rerun_workflow(workflow_id, "retry", request.approver, request.comment, request.async_run)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    response = get_workflow_response(new_workflow_id)
    if response is None:
        raise HTTPException(status_code=500, detail="Failed to create retry workflow")
    return response


@router.post("/workflows/{workflow_id}/resume", response_model=WorkflowResponse, status_code=202)
def workflows_resume(request: WorkflowRerunRequest, workflow_id: str = Depends(owned_workflow)):
    try:
        new_workflow_id = rerun_workflow(workflow_id, "resume", request.approver, request.comment, request.async_run)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    response = get_workflow_response(new_workflow_id)
    if response is None:
        raise HTTPException(status_code=500, detail="Failed to create resumed workflow")
    return response
