from __future__ import annotations

import json
import os
from datetime import datetime
from typing import Annotated, Any, Dict, List, Literal, Optional

from pydantic import AfterValidator, BaseModel, Field, field_validator

from models import FileEntry


MAX_TOTAL_FILE_BYTES = int(os.getenv("MAX_TOTAL_FILE_BYTES", "2000000"))
MAX_CONTEXT_BYTES = 200_000


def _check_total_size(files: List[FileEntry]) -> List[FileEntry]:
    if sum(len(f.content.encode("utf-8", errors="ignore")) for f in files) > MAX_TOTAL_FILE_BYTES:
        raise ValueError(f"The files are too large in total (max {MAX_TOTAL_FILE_BYTES} bytes).")
    return files


def _check_context_size(context: Dict[str, Any]) -> Dict[str, Any]:
    if len(json.dumps(context)) > MAX_CONTEXT_BYTES:
        raise ValueError(f"The context is too large (max {MAX_CONTEXT_BYTES} bytes).")
    return context


Files = Annotated[List[FileEntry], Field(max_length=200), AfterValidator(_check_total_size)]
Context = Annotated[Dict[str, Any], AfterValidator(_check_context_size)]

Severity = Literal["critical", "high", "medium", "low", "info"]
NodeType = Literal["file", "function", "class", "dependency", "api", "test", "owner"]
WorkflowType = Literal["pr_review_swarm", "auto_fix_verifier", "release_captain"]
WorkflowStatus = Literal["queued", "running", "waiting_approval", "completed", "rejected", "failed", "pending"]


class EvidenceRecord(BaseModel):
    source: str
    file_path: str
    line_start: Optional[int] = None
    line_end: Optional[int] = None
    snippet: str = ""
    extractor: str
    relevance_score: float = Field(default=0.5, ge=0, le=1)


class CommonFinding(BaseModel):
    id: str
    type: str
    severity: Severity
    title: str
    summary: str
    file_path: str
    line_start: Optional[int] = Field(default=None, ge=1)
    line_end: Optional[int] = Field(default=None, ge=1)
    snippet: str = ""
    confidence_score: float = Field(..., ge=0, le=1)
    reasoning: str
    suggested_fix: str
    tags: List[str] = Field(default_factory=list)
    evidence: List[EvidenceRecord] = Field(default_factory=list)

    @field_validator("line_end")
    @classmethod
    def validate_line_end(cls, value: Optional[int], info):  # type: ignore[override]
        line_start = info.data.get("line_start")
        if value is not None and line_start is not None and value < line_start:
            raise ValueError("line_end must be greater than or equal to line_start")
        return value


class SecurityScanRequest(BaseModel):
    repository_key: str = "default"
    files: Files
    scan_types: List[str] = Field(
        default_factory=lambda: [
            "secret",
            "dependency",
            "sbom",
            "license",
            "iac",
            "container",
            "prompt_injection",
            "policy",
        ]
    )
    policies: List["SecurityPolicy"] = Field(default_factory=list)
    async_run: bool = False


class SecurityOverview(BaseModel):
    total_findings: int
    critical: int = 0
    high: int = 0
    medium: int = 0
    low: int = 0
    info: int = 0
    scans_run: List[str]
    changed_files: List[str] = Field(default_factory=list)
    cached: bool = False
    policy_failures: int = 0


class SecurityScanResponse(BaseModel):
    scan_id: str
    repository_key: str
    findings: List[CommonFinding]
    sbom: Dict[str, Any] = Field(default_factory=dict)
    overview: SecurityOverview
    redaction_summary: Dict[str, int] = Field(default_factory=dict)
    policy_results: List["PolicyEvaluationResult"] = Field(default_factory=list)
    snapshot_key: Optional[str] = None


class PolicyRule(BaseModel):
    rule_type: Literal["max_severity", "blocked_tag", "required_scan"]
    value: str


class SecurityPolicy(BaseModel):
    name: str
    description: str = ""
    rules: List[PolicyRule]


class PolicyViolation(BaseModel):
    rule_type: str
    message: str
    finding_ids: List[str] = Field(default_factory=list)


class PolicyEvaluationResult(BaseModel):
    id: str
    policy_name: str
    passed: bool
    violations: List[PolicyViolation]
    summary: str


class AnalysisRequest(BaseModel):
    repository_key: str = "default"
    files: Files
    analysis_type: Literal["security_scan", "repository_analysis"] = "security_scan"
    scan_types: List[str] = Field(default_factory=list)
    policies: List[SecurityPolicy] = Field(default_factory=list)


class AnalysisChangeSet(BaseModel):
    changed_files: List[str]
    unchanged_files: List[str]
    snapshot_key: str


class JobStatusResponse(BaseModel):
    id: str
    job_type: str
    status: str
    progress: float
    message: str
    result: Dict[str, Any] = Field(default_factory=dict)
    error: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None


class WorkflowStartRequest(BaseModel):
    workflow_type: WorkflowType
    repository_key: str = "default"
    files: Files = Field(default_factory=list)
    context: Context = Field(default_factory=dict)
    async_run: bool = True


class WorkflowApprovalRequest(BaseModel):
    approved: bool
    approver: str = "system"
    comment: str = ""


class WorkflowRerunRequest(BaseModel):
    approver: str = "system"
    comment: str = ""
    async_run: bool = True


class WorkflowStep(BaseModel):
    id: str
    name: str
    order_index: int
    status: WorkflowStatus
    approval_required: bool = False
    details: Dict[str, Any] = Field(default_factory=dict)


class WorkflowExecutionState(BaseModel):
    workflow_id: str
    workflow_type: WorkflowType
    status: WorkflowStatus
    current_step_index: int = 0
    requires_approval: bool = False
    context: Dict[str, Any] = Field(default_factory=dict)


class WorkflowResponse(BaseModel):
    id: str
    workflow_type: WorkflowType
    status: WorkflowStatus
    requires_approval: bool
    execution_state: WorkflowExecutionState
    context: Dict[str, Any] = Field(default_factory=dict)
    result: Dict[str, Any] = Field(default_factory=dict)
    steps: List[WorkflowStep] = Field(default_factory=list)
    created_at: datetime
    updated_at: Optional[datetime] = None


class WorkflowListResponse(BaseModel):
    workflows: List[WorkflowResponse]


class FindingsListResponse(BaseModel):
    findings: List[CommonFinding]


class SBOMExportResponse(BaseModel):
    repository_key: str
    generated_at: datetime
    components: List[Dict[str, Any]]


class KnowledgeGraphBuildRequest(BaseModel):
    repository_key: str = "default"
    repository_url: Optional[str] = None
    files: Files


class KnowledgeGraphNode(BaseModel):
    id: str
    type: NodeType
    name: str
    file_path: str
    line_start: Optional[int] = None
    line_end: Optional[int] = None
    snippet: str = ""
    metadata: Dict[str, Any] = Field(default_factory=dict)
    evidence: List[EvidenceRecord] = Field(default_factory=list)


class KnowledgeGraphEdge(BaseModel):
    source_id: str
    target_id: str
    type: str
    confidence_score: float = Field(default=0.7, ge=0, le=1)
    reasoning: str
    evidence: List[EvidenceRecord] = Field(default_factory=list)


class KnowledgeGraphSummary(BaseModel):
    node_counts: Dict[str, int]
    edge_counts: Dict[str, int]
    critical_files: List[str] = Field(default_factory=list)
    important_apis: List[str] = Field(default_factory=list)
    files_riskier: List[str] = Field(default_factory=list)


class KnowledgeGraphResponse(BaseModel):
    snapshot_id: str
    repository_key: str
    nodes: List[KnowledgeGraphNode]
    edges: List[KnowledgeGraphEdge]
    summary: KnowledgeGraphSummary
    generated_at: datetime


class SemanticSearchRequest(BaseModel):
    repository_key: str = "default"
    query: str = Field(..., min_length=2, max_length=2_000)
    files: Files = Field(default_factory=list)
    top_k: int = Field(default=8, ge=1, le=25)
    repository_url: Optional[str] = None


class SemanticSearchResult(BaseModel):
    id: str
    node_id: str
    node_type: str
    title: str
    summary: str
    file_path: str
    line_start: Optional[int] = None
    line_end: Optional[int] = None
    snippet: str = ""
    score: float = Field(..., ge=0, le=1)
    reasoning: str
    tags: List[str] = Field(default_factory=list)
    evidence: List[EvidenceRecord] = Field(default_factory=list)


class SemanticSearchResponse(BaseModel):
    repository_key: str
    query: str
    graph_snapshot_id: str
    index_id: str
    results: List[SemanticSearchResult]
