from pydantic import BaseModel, Field, field_validator
from typing import List, Literal, Optional, Dict, Any


_ALLOWED_CATEGORIES = {"Bugs", "Security", "Performance", "Style", "Best Practices"}
_ALLOWED_SEVERITIES = {"High", "Medium", "Low"}


class FileEntry(BaseModel):
    name: str = Field(..., min_length=1, max_length=1024)
    content: str = Field(..., max_length=1_000_000)

    @field_validator("name")
    @classmethod
    def _no_path_traversal(cls, v: str) -> str:
        # Reject absolute paths and traversal to prevent server-side path abuse
        # when downstream services persist or open by name.
        if v.startswith(("/", "\\")) or ".." in v.replace("\\", "/").split("/"):
            raise ValueError("File name must be a relative path without '..'.")
        if "\x00" in v:
            raise ValueError("File name contains null byte.")
        return v


class ReviewRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=200_000, description="The main source code to review")
    language: str = Field(default="auto", max_length=64, description="Programming language")
    files: Optional[List[FileEntry]] = Field(default_factory=list, description="Additional context files")
    custom_instructions: Optional[str] = Field(default="", max_length=8000, description="User custom rules")


class DetectLanguageRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=200_000, description="The source code to detect language from")


class ApplyFixRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=200_000, description="The original source code")
    issue: dict = Field(..., description="The issue object to fix")


class ScoreBreakdown(BaseModel):
    bugs: float = Field(..., ge=0, le=10)
    security: float = Field(..., ge=0, le=10)
    performance: float = Field(..., ge=0, le=10)
    style: float = Field(..., ge=0, le=10)
    best_practices: float = Field(..., ge=0, le=10)


class CodeIssue(BaseModel):
    line: int = Field(..., ge=1)
    category: str
    severity: str
    problem: str = Field(..., min_length=1, max_length=2000)
    suggestion: str = Field(..., min_length=1, max_length=2000)

    @field_validator("category")
    @classmethod
    def _valid_category(cls, v: str) -> str:
        if v not in _ALLOWED_CATEGORIES:
            raise ValueError(f"category must be one of {sorted(_ALLOWED_CATEGORIES)}")
        return v

    @field_validator("severity")
    @classmethod
    def _valid_severity(cls, v: str) -> str:
        if v not in _ALLOWED_SEVERITIES:
            raise ValueError(f"severity must be one of {sorted(_ALLOWED_SEVERITIES)}")
        return v


class ReviewResponse(BaseModel):
    overall_score: float = Field(..., ge=0, le=10)
    language: str
    summary: str
    scores: ScoreBreakdown
    issues: List[CodeIssue]
    # What produced the result: the AI model, built-in pattern checks, or demo data.
    engine: Literal["ai", "static", "mock"] = "ai"


class DetectLanguageResponse(BaseModel):
    language: str


class ApplyFixResponse(BaseModel):
    fixed_code: str
    patch: Optional[str] = None
    commit_message: Optional[str] = None


class ChatMessage(BaseModel):
    role: str
    content: str = Field(..., max_length=8_000)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=8_000)
    code: str = Field(default="", max_length=200_000)
    issues: List[Dict[str, Any]] = Field(default_factory=list, max_length=200)
    chat_history: List[ChatMessage] = Field(default_factory=list, max_length=50)
    intelligence: Optional[Dict[str, Any]] = None
    is_global_mode: Optional[bool] = False


class RepositoryIntelligenceRequest(BaseModel):
    files: List[FileEntry]


class RepositoryIntelligenceResponse(BaseModel):
    project_type: str
    frontend: str
    backend: str
    database: str
    authentication: str
    apis: List[str]
    dependencies: List[str]
    risk_areas: List[str]


class ArchitectureAnalysisRequest(BaseModel):
    files: List[FileEntry]
    intelligence: dict


class ArchitectureAnalysisResponse(BaseModel):
    weakest_modules: List[str]
    tightly_coupled_files: List[str]
    scalability_risks: List[str]
    maintainability_analysis: str
    recommendations: List[str]


class RoadmapItem(BaseModel):
    month: str
    goal: str


class ArchitectureRoadmapResponse(BaseModel):
    future_plan: str
    refactoring_roadmap: List[RoadmapItem]
    scalability_roadmap: List[RoadmapItem]
    engineering_roadmap: List[RoadmapItem]


class TechnicalDebtRequest(BaseModel):
    files: List[FileEntry]
    intelligence: dict


class TechnicalDebtResponse(BaseModel):
    maintainability_score: float
    code_quality_score: float
    complexity_score: float
    testability_score: float
    security_score: float
    overall_health_score: float
    top_issues: List[str]


class RepositoryTraversalResponse(BaseModel):
    repository_structure: Dict[str, Any]
    folders: List[str]
    files: List[str]
    imports: Dict[str, List[str]]
    dependencies: Dict[str, List[str]]
    relationships: Dict[str, List[str]]


class CrossFileSmellFinding(BaseModel):
    issue_type: str
    severity: str
    problem: str
    files_involved: List[str]
    recommended_fixes: List[str]


class CrossFileAnalysisResponse(BaseModel):
    findings: List[CrossFileSmellFinding]


class ChangeImpactRequest(BaseModel):
    target_file: Optional[str] = None
    files: List[FileEntry]
    traversal_data: Dict[str, Any] = Field(default_factory=dict)


class ChangeImpactResponse(BaseModel):
    target_file: str
    affected_files: List[str]
    affected_endpoints: List[str]
    affected_workflows: List[str]
    blast_radius: str


class DeadCodeEntity(BaseModel):
    file_name: str
    entity_type: str
    entity_name: str
    confidence: float
    reason: str


class DeadCodeResponse(BaseModel):
    dead_code: List[DeadCodeEntity]


class DependencyMapResponse(BaseModel):
    file_dependencies: Dict[str, List[str]]
    module_dependencies: Dict[str, List[str]]
    service_dependencies: Dict[str, List[str]]


class RootCauseRequest(BaseModel):
    issue: str
    files: List[FileEntry]


class RootCauseResponse(BaseModel):
    issue: str
    root_cause: str
    affected_files: List[str]
    affected_modules: List[str]
    recommended_fix: str


class SimulationRequest(BaseModel):
    scenario: str
    files: List[FileEntry]
    traversal_data: Dict[str, Any]


class SimulationResponse(BaseModel):
    scenario: str
    failure_chain: List[str]
    impact_level: str


class RepositoryHealthResponse(BaseModel):
    security_score: float
    architecture_score: float
    performance_score: float
    maintainability_score: float
    complexity_score: float
    dependency_risk_score: float
    technical_debt_score: float
    engineering_health_score: float
    historical_trend: str


# --- V2 Models ---

class RepositoryMemoryRequest(BaseModel):
    repository_url: str
    files: List[FileEntry]


class RepositoryMemoryResponse(BaseModel):
    current_scan_id: str
    previous_scan_id: Optional[str]
    improvements: List[str]
    degradations: List[str]
    files_improved: List[str]
    files_riskier: List[str]
    risk_changes: List[str]


class RepositoryTimelineRequest(BaseModel):
    repository_url: str


class TimelineSnapshot(BaseModel):
    month: str
    health_score: float
    architecture_score: float
    technical_debt_score: float
    complexity_score: float
    risk_score: float


class RepositoryTimelineResponse(BaseModel):
    snapshots: List[TimelineSnapshot]
    evolution_summary: str


class BugPredictionRequest(BaseModel):
    files: List[FileEntry]


class BugRiskItem(BaseModel):
    file_name: str
    complexity: str
    dependencies: int
    test_coverage: str
    bug_risk: str
    reason: str


class BugPredictionResponse(BaseModel):
    predictions: List[BugRiskItem]


class RiskHeatmapRequest(BaseModel):
    files: List[FileEntry]


class RiskHeatmapResponse(BaseModel):
    critical_files: List[str]
    high_risk_files: List[str]
    medium_risk_files: List[str]
    low_risk_files: List[str]


class OnboardingAssistantRequest(BaseModel):
    files: List[FileEntry]


class OnboardingPlanDay(BaseModel):
    day: int
    topics: List[str]


class OnboardingAssistantResponse(BaseModel):
    learning_plan: List[OnboardingPlanDay]
    critical_files: List[str]
    critical_services: List[str]
    important_apis: List[str]
    important_database_tables: List[str]
    key_business_flows: List[str]


class DecisionAnalyzerRequest(BaseModel):
    question: str
    files: List[FileEntry]


class DecisionAnalyzerResponse(BaseModel):
    decision: str
    evidence: List[str]
    confidence_score: str
    files_supporting: List[str]


class MigrationPlannerRequest(BaseModel):
    migration_goal: str
    files: List[FileEntry]


class MigrationPhase(BaseModel):
    phase_number: int
    name: str
    description: str


class MigrationPlannerResponse(BaseModel):
    affected_files: List[str]
    migration_phases: List[MigrationPhase]
    risk_assessment: str
    effort_estimation: str
    rollback_strategy: str


class RefactoringSimulatorRequest(BaseModel):
    scenario: str
    files: List[FileEntry]


class RefactoringSimulatorResponse(BaseModel):
    scenario: str
    benefits: List[str]
    risks: List[str]
    affected_files: List[str]
    affected_apis: List[str]
    affected_services: List[str]
    technical_debt_impact: str


class ReleaseReadinessRequest(BaseModel):
    files: List[FileEntry]


class ReleaseReadinessResponse(BaseModel):
    security_score: float
    testing_score: float
    performance_score: float
    complexity_score: float
    overall_score: float
    status: str


class EngineeringCostRequest(BaseModel):
    files: List[FileEntry]


class CostMetric(BaseModel):
    module: str
    maintenance_cost: str
    reason: str


class EngineeringCostResponse(BaseModel):
    maintenance_cost_level: str
    refactoring_cost_level: str
    testing_cost_level: str
    migration_cost_level: str
    support_cost_level: str
    module_breakdown: List[CostMetric]


# --- Bug Intelligence Engine Models ---

class BugIntelligenceRequest(BaseModel):
    files: List[FileEntry]


class FileRisk(BaseModel):
    file: str
    risk_score: int
    risk_level: str
    confidence: int
    reasons: List[str]
    metrics: Dict[str, Any]


class RepositoryAnalysis(BaseModel):
    overall_risk_score: int
    risk_level: str
    files_analyzed: int
    issues_found: int
    critical_issues: int
    high_risk_files: List[str]
    medium_risk_files: List[str]
    low_risk_files: List[str]


class CrossFileFinding(BaseModel):
    issue_id: str = ""
    issue_type: str
    severity: str
    problem: str
    files_involved: List[str] = Field(default_factory=list)
    affected_functions: List[str] = Field(default_factory=list)
    recommended_fix: str = ""
    estimated_fix_effort: str = ""
    security_risk: str = ""
    code_duplication_score: float = 0.0


class FailureChain(BaseModel):
    failure_point: str
    failure_type: str = ""
    direct_impact: List[str] = Field(default_factory=list)
    secondary_impact: List[str] = Field(default_factory=list)
    business_impact: str = ""
    recovery_time_estimate: str = ""
    cascading_risk: str = ""
    mitigation: str = ""


class CriticalPath(BaseModel):
    path: str
    sequence: List[str] = Field(default_factory=list)
    single_points_of_failure: List[str] = Field(default_factory=list)
    overall_reliability: str = ""


class RootCause(BaseModel):
    issue: str
    root_cause: str
    affected_files: List[str] = Field(default_factory=list)
    recommended_fix: str = ""


class HealthScore(BaseModel):
    security_score: float
    performance_score: float
    complexity_score: float
    maintainability_score: float
    testing_score: float
    architecture_score: float
    overall_engineering_health: float


class Recommendation(BaseModel):
    priority: str
    title: str
    description: str
    estimated_effort: str = ""
    business_impact: str = ""
    expected_improvement: str = ""


class BugIntelligenceResponse(BaseModel):
    repository_analysis: RepositoryAnalysis
    file_risks: List[FileRisk]
    cross_file_findings: List[CrossFileFinding]
    failure_propagation: List[FailureChain]
    root_causes: List[RootCause]
    health_scores: HealthScore
    recommendations: List[Recommendation]


class RepositoryScanRequest(BaseModel):
    files: List[FileEntry]


class ModuleAnalysis(BaseModel):
    total_modules: int
    modules_with_tests: int
    modules_without_tests: int
    average_test_coverage: float
    most_complex_modules: List[str]
    most_stable_modules: List[str]


class APIEndpoint(BaseModel):
    path: str
    method: str
    file: str
    dependencies: List[str]


class DatabaseAccess(BaseModel):
    files_with_db_operations: List[str]
    tables_entities: List[str]
    missing_indexes: List[str]


class EnvironmentVariables(BaseModel):
    detected: List[str]
    hardcoded_secrets: List[str]


class RepositoryScanResponse(BaseModel):
    repository_structure: Dict[str, Any]
    module_analysis: ModuleAnalysis
    api_endpoints: List[APIEndpoint]
    database_access: DatabaseAccess
    environment_variables: EnvironmentVariables
    shared_utilities: Dict[str, List[str]]


class FailurePropagationRequest(BaseModel):
    files: List[FileEntry]
    traversal_data: Dict[str, Any]


class FailurePropagationResponse(BaseModel):
    failure_chains: List[FailureChain]
    critical_paths: List[CriticalPath]
    recommendations: List[Recommendation]


class CrossFileBugRequest(BaseModel):
    files: List[FileEntry]
    traversal_data: Dict[str, Any]


class CrossFileBugResponse(BaseModel):
    findings: List[CrossFileFinding]
    summary: Dict[str, Any]


# --- Trend Analysis Models ---

class TrendAnalysisRequest(BaseModel):
    scan_history: List[Dict[str, Any]]


class HealthTrend(BaseModel):
    metric: str
    current: float
    previous: float
    change: str
    trend: str


class TrendSummary(BaseModel):
    overall_improvement: str
    risk_score_change: int
    health_score_change: float
    issue_reduction: int
    time_period: str


class RiskDistribution(BaseModel):
    critical_issues: Dict[str, Any]
    high_issues: Dict[str, Any]
    medium_issues: Dict[str, Any]
    low_issues: Dict[str, Any]


class TrendPrediction(BaseModel):
    next_scan_risk_score: int
    expected_health_score: float
    time_to_critical: str
    recommendations: List[str]


class TrendAnalysisResponse(BaseModel):
    trend_summary: TrendSummary
    health_trends: List[HealthTrend]
    risk_distribution: RiskDistribution
    improvement_areas: List[str]
    regression_areas: List[str]
    predictions: TrendPrediction


# --- Team Aggregation Models ---

class TeamAggregationRequest(BaseModel):
    files: List[FileEntry]
    team_mapping: Dict[str, str]


class TeamAnalysis(BaseModel):
    team_name: str
    files: List[str]
    risk_score: int
    health_score: float
    critical_issues: int
    high_issues: int
    medium_issues: int
    top_issues: List[str]
    recommendations: List[str]


class TeamSummary(BaseModel):
    total_teams: int
    average_risk_score: float
    average_health_score: float
    total_critical_issues: int
    total_high_issues: int
    team_with_highest_risk: str
    team_with_lowest_risk: str


class TeamAggregationResponse(BaseModel):
    teams: List[TeamAnalysis]
    summary: TeamSummary


# --- Auto Remediation Models ---

class AutoRemediationRequest(BaseModel):
    files: List[FileEntry]
    issues: List[Dict[str, Any]]


class FixSuggestion(BaseModel):
    issue_id: str
    file: str
    issue_type: str
    current_code: str
    suggested_fix: str
    fix_type: str
    confidence: int
    estimated_effort: str
    risk_reduction: str


class RemediationSummary(BaseModel):
    total_fixes: int
    critical_fixes: int
    high_fixes: int
    medium_fixes: int
    total_effort: str
    estimated_risk_reduction: str
    auto_fixable: bool


class AutoRemediationResponse(BaseModel):
    fixes: List[FixSuggestion]
    summary: RemediationSummary
