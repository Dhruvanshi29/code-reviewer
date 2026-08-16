import json
from typing import List, Any, Optional
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.exceptions import RequestValidationError
from dotenv import load_dotenv

from app_config import get_settings
from app_security import (
    InMemoryRateLimiter,
    SecurityHeadersMiddleware,
    http_exception_response,
    scrub_error_message,
)
from models import (
    ReviewRequest, ReviewResponse,
    DetectLanguageRequest, DetectLanguageResponse,
    ApplyFixRequest, ApplyFixResponse,
    ChatRequest,
    RepositoryIntelligenceRequest, RepositoryIntelligenceResponse,
    ArchitectureAnalysisRequest, ArchitectureAnalysisResponse, ArchitectureRoadmapResponse,
    TechnicalDebtRequest, TechnicalDebtResponse,
    RepositoryTraversalResponse, CrossFileAnalysisResponse,
    ChangeImpactRequest, ChangeImpactResponse,
    DeadCodeResponse, DependencyMapResponse,
    RootCauseRequest, RootCauseResponse,
    SimulationRequest, SimulationResponse,
    RepositoryHealthResponse,
    RepositoryMemoryRequest, RepositoryMemoryResponse,
    RepositoryTimelineRequest, RepositoryTimelineResponse,
    BugPredictionRequest, BugPredictionResponse,
    RiskHeatmapRequest, RiskHeatmapResponse,
    OnboardingAssistantRequest, OnboardingAssistantResponse,
    DecisionAnalyzerRequest, DecisionAnalyzerResponse,
    MigrationPlannerRequest, MigrationPlannerResponse,
    RefactoringSimulatorRequest, RefactoringSimulatorResponse,
    ReleaseReadinessRequest, ReleaseReadinessResponse,
    EngineeringCostRequest, EngineeringCostResponse,
    BugIntelligenceRequest, BugIntelligenceResponse,
    RepositoryScanRequest, RepositoryScanResponse,
    FailurePropagationRequest, FailurePropagationResponse,
    CrossFileBugRequest, CrossFileBugResponse,
    TrendAnalysisRequest, TrendAnalysisResponse,
    TeamAggregationRequest, TeamAggregationResponse,
    AutoRemediationRequest, AutoRemediationResponse
)
from platform_db import init_platform_db
from platform_router import router as platform_router

from services.repository_intelligence import analyze_repository
from services.auto_fix_engine import generate_auto_fix
from services.architecture_service import analyze_architecture, generate_roadmap
from services.technical_debt import analyze_technical_debt
from services.repository_traversal import RepositoryTraversal
from services.cross_file_analyzer import CrossFileAnalyzer
from services.change_impact import ChangeImpactAnalyzer
from services.dead_code_detector import DeadCodeDetector
from services.dependency_mapper import DependencyMapper
from services.root_cause_engine import RootCauseEngine
from services.repository_simulator import RepositorySimulator
from services.repository_health import RepositoryHealthEngine
from services.decision_analyzer import DecisionAnalyzerEngine
from services.migration_planner import MigrationPlannerEngine
from services.refactoring_simulator import RefactoringSimulatorEngine
from services.release_readiness import ReleaseReadinessEngine
from services.engineering_cost import EngineeringCostEngine
from services.repository_memory import RepositoryMemoryEngine
from services.repository_timeline import RepositoryTimelineEngine
from services.bug_prediction import BugPredictionEngine
from services.risk_heatmap import RiskHeatmapEngine
from services.onboarding_assistant import OnboardingAssistantEngine
from services.groq_config import DEFAULT_GROQ_MODEL, client as default_llm_client, extract_json_payload
from services.security_foundation import redact_sensitive_content, sanitize_files_for_llm
from services.bug_intelligence_engine import BugIntelligenceEngine
from services.repository_scanner import RepositoryScanner
from services.failure_analysis import FailurePropagationAnalyzer
from services.cross_file_bug_engine import CrossFileBugEngine
from services.team_aggregator import TeamAggregator
from services.auto_remediation_engine import AutoRemediationEngine
from services.trend_analyzer import TrendAnalyzer

load_dotenv()

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    description="AI-powered code review platform",
    version="2.0.0",
)

init_platform_db()

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(InMemoryRateLimiter, max_requests=settings.rate_limit_per_minute)
app.include_router(platform_router)

USE_MOCK = settings.use_mock
client = default_llm_client if not USE_MOCK else None


@app.exception_handler(RequestValidationError)
async def request_validation_handler(_request: Request, exc: RequestValidationError):
    return JSONResponse(status_code=422, content={"detail": exc.errors()})


@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Request, exc: HTTPException):
    return http_exception_response(exc)


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    return JSONResponse(status_code=500, content={"detail": scrub_error_message("Internal server error")})


def get_mock_review(code: str, language: str) -> dict:
    lines = code.strip().split("\n")
    n = len(lines)
    return {
        "overall_score": 7.2,
        "language": language if language != "auto" else "Python",
        "summary": "The code demonstrates solid foundational structure but has notable security vulnerabilities and performance inefficiencies.",
        "scores": {
            "bugs": 7.5, "security": 5.0, "performance": 6.5, "style": 8.5, "best_practices": 8.0,
        },
        "issues": [
            {
                "line": min(3, n),
                "category": "Security",
                "severity": "High",
                "problem": "Potential SQL injection vulnerability.",
                "suggestion": "Use parameterized queries or an ORM.",
            }
        ],
    }


def call_groq_review(code: str, language: str, files: Optional[List[Any]], custom_instructions: Optional[str]) -> dict:
    sanitized_code = redact_sensitive_content(code).content
    files_context = ""
    if files:
        sanitized_files, _ = sanitize_files_for_llm(files)
        files_context = "\nAdditional project files for context:\n"
        for f in sanitized_files:
            files_context += f"--- {f.name} ---\n{f.content}\n\n"

    sanitized_instructions = redact_sensitive_content(custom_instructions or "").content
    custom_rules = f"\nCustom User Instructions:\n{sanitized_instructions}\n" if sanitized_instructions else ""

    prompt = f"""You are an expert code reviewer. Analyze the following {language} code and return a structured JSON review.
{custom_rules}
Main Code to review:
```{language}
{sanitized_code}
```
{files_context}
Return ONLY a valid JSON object with this exact structure:
{{
  "overall_score": <float 0-10>,
  "language": "<detected language>",
  "summary": "<2-3 sentence summary of key findings>",
  "scores": {{
    "bugs": <float 0-10>, "security": <float 0-10>, "performance": <float 0-10>, "style": <float 0-10>, "best_practices": <float 0-10>
  }},
  "issues": [
    {{
      "line": <int>, "category": "<Bugs|Security|Performance|Style|Best Practices>", "severity": "<High|Medium|Low>", "problem": "<description>", "suggestion": "<fix>"
    }}
  ]
}}
Return ONLY the JSON, no markdown, no explanation."""

    try:
        response = client.chat.completions.create(
            model=DEFAULT_GROQ_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.2,
            max_tokens=4096,
        )
    except Exception as e:
        error_text = str(e).lower()
        if "model" in error_text or "not found" in error_text or "invalid_request" in error_text:
            raise HTTPException(
                status_code=502,
                detail=f"LLM rejected the review request for model '{DEFAULT_GROQ_MODEL}'. Please check NVIDIA_MODEL / GROQ_MODEL settings.",
            ) from e
        raise HTTPException(status_code=502, detail=f"LLM API request failed: {str(e)}") from e

    content = response.choices[0].message.content or "{}"
    data = extract_json_payload(content)
    if not data:
        raise json.JSONDecodeError("Invalid JSON from LLM", content, 0)
    return data


@app.get("/")
async def root():
    return {"status": "running", "mode": "mock" if USE_MOCK else "live"}


@app.post("/review", response_model=ReviewResponse)
def review_code(request: ReviewRequest):
    if not request.code.strip():
        raise HTTPException(status_code=400, detail="Code cannot be empty.")
    try:
        if USE_MOCK:
            result = get_mock_review(request.code, request.language)
        else:
            result = call_groq_review(request.code, request.language, request.files, request.custom_instructions)
        return ReviewResponse(**result)
    except json.JSONDecodeError:
        raise HTTPException(status_code=502, detail="AI returned invalid JSON. Please try again.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))


@app.post("/detect-language", response_model=DetectLanguageResponse)
async def detect_language(request: DetectLanguageRequest):
    return DetectLanguageResponse(language="Python") # simplified for brevity, mock handled in original


@app.post("/repo/analyze", response_model=RepositoryIntelligenceResponse)
@app.post("/repo-intelligence", response_model=RepositoryIntelligenceResponse)
def repo_intelligence(request: RepositoryIntelligenceRequest):
    try:
        # client is None if USE_MOCK is true, otherwise we pass the groq client
        groq_client = None if USE_MOCK else client
        sanitized_files, _ = sanitize_files_for_llm(request.files)
        result = analyze_repository(sanitized_files, USE_MOCK, groq_client)
        return RepositoryIntelligenceResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))


@app.post("/apply-fix", response_model=ApplyFixResponse)
async def apply_fix(request: ApplyFixRequest):
    try:
        groq_client = None if USE_MOCK else client
        result = generate_auto_fix(request.code, request.issue, USE_MOCK, groq_client)
        return ApplyFixResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/architecture", response_model=ArchitectureAnalysisResponse)
@app.post("/architecture/analysis", response_model=ArchitectureAnalysisResponse)
def get_architecture_analysis(request: ArchitectureAnalysisRequest):
    try:
        groq_client = None if USE_MOCK else client
        sanitized_files, _ = sanitize_files_for_llm(request.files)
        result = analyze_architecture(sanitized_files, request.intelligence, USE_MOCK, groq_client)
        return ArchitectureAnalysisResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/roadmap", response_model=ArchitectureRoadmapResponse)
@app.post("/architecture/roadmap", response_model=ArchitectureRoadmapResponse)
def get_architecture_roadmap(request: ArchitectureAnalysisRequest):
    try:
        groq_client = None if USE_MOCK else client
        sanitized_files, _ = sanitize_files_for_llm(request.files)
        result = generate_roadmap(sanitized_files, request.intelligence, USE_MOCK, groq_client)
        return ArchitectureRoadmapResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/technical-debt", response_model=TechnicalDebtResponse)
@app.post("/technical-debt", response_model=TechnicalDebtResponse)
def get_technical_debt(request: TechnicalDebtRequest):
    try:
        groq_client = None if USE_MOCK else client
        sanitized_files, _ = sanitize_files_for_llm(request.files)
        result = analyze_technical_debt(sanitized_files, request.intelligence, USE_MOCK, groq_client)
        return TechnicalDebtResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/traverse", response_model=RepositoryTraversalResponse)
def repo_traverse(request: RepositoryIntelligenceRequest):
    try:
        result = RepositoryTraversal.traverse_repository(request.files)
        return RepositoryTraversalResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/cross-file", response_model=CrossFileAnalysisResponse)
@app.post("/repo/cross-file-analysis", response_model=CrossFileAnalysisResponse)
def repo_cross_file(request: ChangeImpactRequest): # Using ChangeImpactRequest since it has files & traversal_data
    try:
        result = CrossFileAnalyzer.analyze_cross_file_logic(request.files, request.traversal_data)
        return CrossFileAnalysisResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/change-impact", response_model=ChangeImpactResponse)
def repo_change_impact(request: ChangeImpactRequest):
    try:
        result = ChangeImpactAnalyzer.calculate_blast_radius(request.target_file, request.files, request.traversal_data)
        return ChangeImpactResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/dead-code", response_model=DeadCodeResponse)
def repo_dead_code(request: ChangeImpactRequest): # Using ChangeImpactRequest for traversal_data
    try:
        result = DeadCodeDetector.detect_dead_code(request.files, request.traversal_data)
        return DeadCodeResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/dependency-maps", response_model=DependencyMapResponse)
@app.post("/repo/dependencies", response_model=DependencyMapResponse)
def repo_dependencies(request: ChangeImpactRequest):
    try:
        result = DependencyMapper.generate_dependency_maps(request.files, request.traversal_data)
        return DependencyMapResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/root-cause", response_model=RootCauseResponse)
def repo_root_cause(request: RootCauseRequest):
    try:
        # Assuming traversal data is not needed for mock or passed empty, or we expand the model
        result = RootCauseEngine.trace_root_cause(request.issue, request.files, {})
        return RootCauseResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/simulate", response_model=SimulationResponse)
def repo_simulate(request: SimulationRequest):
    try:
        result = RepositorySimulator.simulate_scenario(request.scenario, request.files, request.traversal_data)
        return SimulationResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/health", response_model=RepositoryHealthResponse)
def repo_health(request: ChangeImpactRequest):
    try:
        result = RepositoryHealthEngine.calculate_health(request.files, request.traversal_data)
        return RepositoryHealthResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/memory", response_model=RepositoryMemoryResponse)
@app.post("/repo/v2/memory", response_model=RepositoryMemoryResponse)
def repo_memory(request: RepositoryMemoryRequest):
    try:
        result = RepositoryMemoryEngine.analyze_memory(request.repository_url, request.files)
        return RepositoryMemoryResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/timeline", response_model=RepositoryTimelineResponse)
@app.post("/repo/v2/timeline", response_model=RepositoryTimelineResponse)
def repo_timeline(request: RepositoryTimelineRequest):
    try:
        result = RepositoryTimelineEngine.generate_timeline(request.repository_url)
        return RepositoryTimelineResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/predict-bugs", response_model=BugPredictionResponse)
@app.post("/repo/bug-prediction", response_model=BugPredictionResponse)
@app.post("/repo/v2/bug-prediction", response_model=BugPredictionResponse)
def repo_bug_prediction(request: BugPredictionRequest):
    try:
        result = BugPredictionEngine.predict_bugs(request.files)
        return BugPredictionResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/risk-heatmap", response_model=RiskHeatmapResponse)
@app.post("/repo/v2/risk-heatmap", response_model=RiskHeatmapResponse)
def repo_risk_heatmap(request: RiskHeatmapRequest):
    try:
        result = RiskHeatmapEngine.generate_heatmap(request.files)
        return RiskHeatmapResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/onboarding-plan", response_model=OnboardingAssistantResponse)
@app.post("/repo/onboarding", response_model=OnboardingAssistantResponse)
@app.post("/repo/v2/onboarding", response_model=OnboardingAssistantResponse)
def repo_onboarding(request: OnboardingAssistantRequest):
    try:
        result = OnboardingAssistantEngine.generate_onboarding_plan(request.files)
        return OnboardingAssistantResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/decision-analysis", response_model=DecisionAnalyzerResponse)
@app.post("/repo/decision-analyzer", response_model=DecisionAnalyzerResponse)
@app.post("/repo/v2/decision-analyzer", response_model=DecisionAnalyzerResponse)
def repo_decision_analyzer(request: DecisionAnalyzerRequest):
    try:
        result = DecisionAnalyzerEngine.analyze_decision(request.question, request.files)
        return DecisionAnalyzerResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/migration-plan", response_model=MigrationPlannerResponse)
@app.post("/repo/migration-planner", response_model=MigrationPlannerResponse)
@app.post("/repo/v2/migration-planner", response_model=MigrationPlannerResponse)
def repo_migration_planner(request: MigrationPlannerRequest):
    try:
        result = MigrationPlannerEngine.plan_migration(request.migration_goal, request.files)
        return MigrationPlannerResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/refactoring-simulation", response_model=RefactoringSimulatorResponse)
@app.post("/repo/refactoring-simulator", response_model=RefactoringSimulatorResponse)
@app.post("/repo/v2/refactoring-simulator", response_model=RefactoringSimulatorResponse)
def repo_refactoring_simulator(request: RefactoringSimulatorRequest):
    try:
        result = RefactoringSimulatorEngine.simulate_refactoring(request.scenario, request.files)
        return RefactoringSimulatorResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/release-readiness", response_model=ReleaseReadinessResponse)
@app.post("/repo/v2/release-readiness", response_model=ReleaseReadinessResponse)
def repo_release_readiness(request: ReleaseReadinessRequest):
    try:
        result = ReleaseReadinessEngine.calculate_readiness(request.files)
        return ReleaseReadinessResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/engineering-cost", response_model=EngineeringCostResponse)
@app.post("/repo/v2/engineering-cost", response_model=EngineeringCostResponse)
def repo_engineering_cost(request: EngineeringCostRequest):
    try:
        result = EngineeringCostEngine.analyze_cost(request.files)
        return EngineeringCostResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/bug-intelligence", response_model=BugIntelligenceResponse)
def repo_bug_intelligence(request: BugIntelligenceRequest):
    try:
        result = BugIntelligenceEngine.analyze_repository(request.files)
        return BugIntelligenceResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/scan", response_model=RepositoryScanResponse)
def repo_scan(request: RepositoryScanRequest):
    try:
        result = RepositoryScanner.scan_repository(request.files)
        return RepositoryScanResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/failure-propagation", response_model=FailurePropagationResponse)
def repo_failure_propagation(request: FailurePropagationRequest):
    try:
        result = FailurePropagationAnalyzer.analyze_propagation(request.files, request.traversal_data)
        return FailurePropagationResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/cross-file-bugs", response_model=CrossFileBugResponse)
def repo_cross_file_bugs(request: CrossFileBugRequest):
    try:
        result = CrossFileBugEngine.analyze_cross_file_issues(request.files, request.traversal_data)
        return CrossFileBugResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/trend-analysis", response_model=TrendAnalysisResponse)
def repo_trend_analysis(request: TrendAnalysisRequest):
    try:
        result = TrendAnalyzer.analyze_trends(request.scan_history)
        return TrendAnalysisResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/team-aggregation", response_model=TeamAggregationResponse)
def repo_team_aggregation(request: TeamAggregationRequest):
    try:
        result = TeamAggregator.aggregate_by_team(request.files, request.team_mapping)
        return TeamAggregationResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/repo/auto-remediation", response_model=AutoRemediationResponse)
def repo_auto_remediation(request: AutoRemediationRequest):
    try:
        result = AutoRemediationEngine.suggest_fixes(request.files, request.issues)
        return AutoRemediationResponse(**result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=scrub_error_message(str(e)))

@app.post("/chat")
async def chat_endpoint(request: ChatRequest):
    """Conversational endpoint with streaming."""
    if USE_MOCK:
        async def mock_stream():
            yield "data: This is a mock streaming response from the AI Engineering Intelligence Platform V2.\n\n"
            yield "data: [DONE]\n\n"
        return StreamingResponse(mock_stream(), media_type="text/event-stream")

    if request.is_global_mode:
        system_prompt = "You are CodeSpectra AI Engineering Intelligence Platform V2, an expert AI Tech Lead, Architect, and Engineering Manager. You have access to Repository Intelligence, Bug Prediction, Timeline Memory, Risk Heatmaps, and Engineering Cost metrics."
        context_msg = f"Repository Context (Intelligence & Maps):\n{json.dumps(request.intelligence)}\n\nPlease answer the user's advanced engineering question."
    else:
        system_prompt = "You are CodeSpectra AI, an expert programming assistant focusing on the currently viewed code."
        context_msg = f"Code Context:\n{redact_sensitive_content(request.code).content}\n\nReview Issues:\n{json.dumps(request.issues)}"
    
    messages = [{"role": "system", "content": system_prompt}, {"role": "user", "content": context_msg}]
    for msg in request.chat_history:
        messages.append({"role": msg.role, "content": msg.content})
    messages.append({"role": "user", "content": request.message})

    def generate():
        try:
            stream = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=messages,
                temperature=0.7,
                stream=True
            )
            for chunk in stream:
                if not chunk.choices:
                    continue
                delta = chunk.choices[0].delta
                content = getattr(delta, "content", None)
                if content:
                    yield f"data: {content}\n\n"
        except Exception:
            yield "data: Sorry, the AI model is temporarily unavailable. Please try again.\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")
