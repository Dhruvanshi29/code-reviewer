import asyncio
import json
import logging
from contextlib import asynccontextmanager
from typing import List, Any, Optional
from fastapi import FastAPI, HTTPException, Request, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import ValidationError
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.exceptions import RequestValidationError
from dotenv import load_dotenv

from app_config import get_settings
from app_security import (
    BodySizeLimitMiddleware,
    InMemoryRateLimiter,
    RequestIDMiddleware,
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
from services.groq_config import (
    DEFAULT_GROQ_MODEL,
    USE_MOCK,
    LLMUnavailableError,
    client as default_llm_client,
    extract_json_payload,
)
from services.static_graph import build_static_graph
from services.static_review import static_review
from services.security_foundation import (
    redact_sensitive_content,
    sanitize_files_for_llm,
)
from services.bug_intelligence_engine import BugIntelligenceEngine
from services.repository_scanner import RepositoryScanner
from services.failure_analysis import FailurePropagationAnalyzer
from services.cross_file_bug_engine import CrossFileBugEngine
from services.team_aggregator import TeamAggregator
from services.auto_remediation_engine import AutoRemediationEngine
from services.trend_analyzer import TrendAnalyzer
from services.language_detector import detect_language as detect_language_impl
from services.auth import Principal, get_principal, require_role
from services.audit_log import AuditLogRecord, cost_summary, query_audit, record_audit  # noqa: F401
from services.observability import install_observability
from services.health import deep_health
from services.cache_service import cache_key, get as cache_get, put as cache_put, stats as cache_stats
from services.circuit_breaker import CircuitOpenError, LLM_BREAKER
from services.llm_metrics import LLMUsage, estimate_from_text, usage_from_openai_response
from services.prometheus_metrics import record_cost as _record_llm_cost
from services.request_replay import get_replay, record_replay
from services.retention import delete_expired_forever
from services.csrf import CSRFMiddleware
from services.sentry_init import init_sentry

load_dotenv()

settings = get_settings()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s [%(request_id)s] %(message)s",
)


class _RequestIdFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        if not hasattr(record, "request_id"):
            record.request_id = "-"
        return True


_request_id_filter = _RequestIdFilter()
logging.getLogger().addFilter(_request_id_filter)
for _handler in logging.getLogger().handlers:
    _handler.addFilter(_request_id_filter)
logger = logging.getLogger("codespectra")

# Per-request payload guardrails to prevent DoS and runaway LLM costs.
MAX_CODE_BYTES = int(__import__("os").getenv("MAX_CODE_BYTES", "200000"))          # 200 KB
MAX_FILES = int(__import__("os").getenv("MAX_FILES", "200"))
MAX_TOTAL_FILE_BYTES = int(__import__("os").getenv("MAX_TOTAL_FILE_BYTES", "2000000"))  # 2 MB
# Every request, whatever its route. Leaves room for JSON around the 2 MB of files.
MAX_BODY_BYTES = int(__import__("os").getenv("MAX_BODY_BYTES", "4000000"))
MAX_CONTEXT_CHARS = int(__import__("os").getenv("MAX_CONTEXT_CHARS", "60000"))
MAX_CUSTOM_INSTRUCTIONS_BYTES = int(__import__("os").getenv("MAX_CUSTOM_INSTRUCTIONS_BYTES", "8000"))


def _enforce_payload_limits(
    code: Optional[str] = None,
    files: Optional[List[Any]] = None,
    custom_instructions: Optional[str] = None,
) -> None:
    if code is not None and len(code.encode("utf-8", errors="ignore")) > MAX_CODE_BYTES:
        raise HTTPException(status_code=413, detail=f"Code exceeds max size ({MAX_CODE_BYTES} bytes).")
    if custom_instructions and len(custom_instructions.encode("utf-8", errors="ignore")) > MAX_CUSTOM_INSTRUCTIONS_BYTES:
        raise HTTPException(status_code=413, detail="Custom instructions exceed max size.")
    if files:
        if len(files) > MAX_FILES:
            raise HTTPException(status_code=413, detail=f"Too many files (max {MAX_FILES}).")
        total = 0
        for f in files:
            content = getattr(f, "content", "") or ""
            total += len(content.encode("utf-8", errors="ignore"))
            if total > MAX_TOTAL_FILE_BYTES:
                raise HTTPException(status_code=413, detail="Total file payload exceeds max size.")


def _prepare_repository_files(files: List[Any]) -> List[Any]:
    """Apply one consistent safety boundary before repository content reaches an LLM."""
    _enforce_payload_limits(files=files)
    sanitized_files, _ = sanitize_files_for_llm(files)
    return sanitized_files


def _traversal(files: List[Any], supplied: Optional[dict]) -> dict:
    """Use the caller's repository map, or read one from the files."""
    if supplied and any(supplied.get(key) for key in ("imports", "relationships", "dependencies")):
        return supplied
    return build_static_graph(files)


UNREADABLE_REPLY = "The AI sent back an answer we could not read. Please try again."


def _service_http_exception(error: Exception) -> HTTPException:
    """Preserve deliberate HTTP status codes while hiding unexpected details."""
    if isinstance(error, HTTPException):
        return error
    if isinstance(error, LLMUnavailableError):
        return HTTPException(status_code=503, detail=str(error))
    logger.error("Request failed", exc_info=error)
    if isinstance(error, ValidationError):
        return HTTPException(status_code=502, detail=UNREADABLE_REPLY)
    return HTTPException(status_code=500, detail=scrub_error_message(str(error)))


app = FastAPI(
    title=settings.app_name,
    description="AI-powered code review platform",
    version="2.0.0",
    lifespan=None,  # replaced below after init_platform_db is defined
    # On every route, so a new one cannot forget it. Only rejects when AUTH_REQUIRED is on.
    dependencies=[Depends(get_principal)],
)


@asynccontextmanager
async def _lifespan(_app: FastAPI):
    cleanup = asyncio.create_task(delete_expired_forever())
    try:
        yield
    finally:
        cleanup.cancel()
        try:
            from services.webhook_service import shutdown as _webhook_shutdown
            _webhook_shutdown()
        except Exception:  # pragma: no cover - best-effort
            logger.exception("webhook shutdown failed")


app.router.lifespan_context = _lifespan

init_sentry()
# Reviews do not need the database, so an outage must not stop the API starting.
try:
    init_platform_db()
except Exception:
    logger.exception("database initialisation failed at startup")

# Apply any pending SQL migrations. Best-effort: don't crash the app on error
# because SQLite dev DBs may not need them.
try:
    from services.migrations_runner import apply_migrations
    apply_migrations()
except Exception:  # pragma: no cover
    logger.exception("migrations runner failed at startup")

app.add_middleware(BodySizeLimitMiddleware, max_bytes=MAX_BODY_BYTES)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Request-ID", "X-CSRF-Token", "X-API-Key"],
    expose_headers=["X-Request-ID"],
    max_age=600,
)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(CSRFMiddleware)
app.add_middleware(InMemoryRateLimiter, max_requests=settings.rate_limit_per_minute)
app.add_middleware(RequestIDMiddleware)
app.include_router(platform_router)

install_observability(app)

client = default_llm_client if not USE_MOCK else None


@app.exception_handler(RequestValidationError)
async def request_validation_handler(_request: Request, exc: RequestValidationError):
    # Without "ctx" (not always JSON) or "input" (the caller's whole file, sent back).
    return JSONResponse(status_code=422, content={"detail": [{k: e[k] for k in ("type", "loc", "msg")} for e in exc.errors()]})


@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Request, exc: HTTPException):
    return http_exception_response(exc)


@app.exception_handler(LLMUnavailableError)
async def llm_unavailable_handler(_request: Request, exc: LLMUnavailableError):
    return JSONResponse(status_code=503, content={"detail": str(exc)})


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    rid = getattr(request.state, "request_id", "-")
    logger.error("Unhandled exception on %s %s", request.method, request.url.path,
                 extra={"request_id": rid}, exc_info=exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error", "request_id": rid},
        headers={"X-Request-ID": rid},
    )


def get_mock_review(code: str, language: str) -> dict:
    lines = code.strip().split("\n")
    n = len(lines)
    return {
        "overall_score": 7.2,
        "engine": "mock",
        "language": language,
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


def call_groq_review(
    code: str,
    language: str,
    files: Optional[List[Any]],
    custom_instructions: Optional[str],
) -> tuple[dict, LLMUsage]:
    sanitized_code = redact_sensitive_content(code).content
    # Numbered lines keep the model's line references accurate.
    numbered_code = "\n".join(f"{n}: {line}" for n, line in enumerate(sanitized_code.split("\n"), 1))
    files_context = ""
    if files:
        sanitized_files, _ = sanitize_files_for_llm(files)
        files_context = "\nAdditional project files for context:\n"
        for f in sanitized_files:
            entry = f"--- {f.name} ---\n{f.content}\n\n"
            # A whole repository would overflow the model's input limit.
            if len(files_context) + len(entry) > MAX_CONTEXT_CHARS:
                continue
            files_context += entry

    sanitized_instructions = redact_sensitive_content(custom_instructions or "").content
    custom_rules = f"\nCustom User Instructions:\n{sanitized_instructions}\n" if sanitized_instructions else ""

    prompt = f"""You are an expert code reviewer. Analyze the following {language} code and return a structured JSON review.
{custom_rules}
Main Code to review (each line starts with its number, which is not part of the code):
```{language}
{numbered_code}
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

    # Deterministic cache key. Custom instructions + file bytes participate so a
    # meaningful change always invalidates the cache.
    ckey = cache_key("review-v3", language, prompt)
    cached = cache_get(ckey)
    if cached is not None:
        return cached, LLMUsage()

    def _do_call() -> Any:
        return client.chat.completions.create(
            model=DEFAULT_GROQ_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.2,
            response_format={"type": "json_object"},
        )

    try:
        response = LLM_BREAKER.call(_do_call)
    except (CircuitOpenError, LLMUnavailableError):
        logger.warning("AI review unavailable; using built-in checks")
        return static_review(code, language), LLMUsage()

    content = response.choices[0].message.content or "{}"
    data = extract_json_payload(content)
    if not data:
        raise json.JSONDecodeError("Invalid JSON from LLM", content, 0)
    _normalize_review_payload(data, language)
    usage = usage_from_openai_response(response)
    if usage.prompt_tokens == 0 and usage.completion_tokens == 0:
        usage = estimate_from_text(prompt, content)
    cache_put(ckey, data)
    return data, usage


_CATEGORY_KEYWORDS = (
    ("secur", "Security"),
    ("vulnerab", "Security"),
    ("perf", "Performance"),
    ("bug", "Bugs"),
    ("error", "Bugs"),
    ("logic", "Bugs"),
    ("correct", "Bugs"),
    ("reliab", "Bugs"),
    ("style", "Style"),
    ("format", "Style"),
    ("naming", "Style"),
    ("readab", "Style"),
)


def _normalize_review_payload(data: dict, language: str) -> None:
    """Fit an LLM reply to the response model so a stray category name or
    out-of-range score cannot fail the whole review."""
    data["engine"] = "ai"
    data["language"] = str(data.get("language") or language)
    data["summary"] = str(data.get("summary") or "Review complete.")
    if not isinstance(data.get("scores"), dict):
        data["scores"] = {}
    scores = data["scores"]
    if isinstance(scores, dict):
        for key in ("bugs", "security", "performance", "style", "best_practices"):
            try:
                scores[key] = max(0.0, min(10.0, float(scores.get(key, 0))))
            except (TypeError, ValueError):
                scores[key] = 0.0
    try:
        data["overall_score"] = max(0.0, min(10.0, float(data.get("overall_score", 0))))
    except (TypeError, ValueError):
        data["overall_score"] = 0.0
    issues = []
    for issue in data.get("issues") or []:
        if not isinstance(issue, dict) or not issue.get("problem"):
            continue
        try:
            line = max(1, int(issue.get("line", 1)))
        except (TypeError, ValueError):
            line = 1
        severity = str(issue.get("severity", "")).strip().capitalize()
        severity = "High" if severity == "Critical" else severity
        category = str(issue.get("category", "")).lower()
        issues.append({
            "line": line,
            "category": next((name for word, name in _CATEGORY_KEYWORDS if word in category), "Best Practices"),
            "severity": severity if severity in ("High", "Medium", "Low") else "Medium",
            "problem": str(issue["problem"])[:2000],
            "suggestion": str(issue.get("suggestion") or "Review this line.")[:2000],
        })
    data["issues"] = issues


@app.get("/", tags=["Meta"], summary="Service root")
async def root():
    return {"status": "running", "mode": "mock" if USE_MOCK else "live"}


@app.get("/health", tags=["Meta"], summary="Liveness probe")
async def health():
    return {"status": "ok", "mode": "mock" if USE_MOCK else "live"}


@app.get("/health/deep", tags=["Meta"], summary="Readiness probe (DB + LLM)")
async def health_deep():
    result = deep_health()
    if result["status"] != "ok":
        return JSONResponse(status_code=503, content=result)
    return result


@app.get(
    "/admin/audit",
    tags=["Admin"],
    summary="Paginated audit log (admin/service role)",
)
def admin_audit_list(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    action: Optional[str] = None,
    actor_subject: Optional[str] = None,
    outcome: Optional[str] = None,
    _principal: Principal = Depends(require_role("admin", "service")),
):
    return {
        "items": query_audit(
            limit=limit,
            offset=offset,
            action=action,
            actor_subject=actor_subject,
            outcome=outcome,
        ),
        "limit": limit,
        "offset": offset,
    }


@app.get(
    "/admin/cost",
    tags=["Admin"],
    summary="LLM spend summary over the last N days",
)
def admin_cost(
    days: int = Query(30, ge=1, le=365),
    _principal: Principal = Depends(require_role("admin", "service")),
):
    return cost_summary(days=days)


@app.get(
    "/admin/replay/{request_id}",
    tags=["Admin"],
    summary="Retrieve a persisted request payload for support / debugging",
)
def admin_replay(
    request_id: str,
    _principal: Principal = Depends(require_role("admin", "service")),
):
    result = get_replay(request_id)
    if result is None:
        raise HTTPException(status_code=404, detail="No replay for that request_id")
    return result


@app.get(
    "/admin/cache",
    tags=["Admin"],
    summary="LLM response cache stats",
)
def admin_cache(_principal: Principal = Depends(require_role("admin", "service"))):
    return cache_stats()


@app.post(
    "/review",
    response_model=ReviewResponse,
    tags=["Code Review"],
    summary="Review a single code snippet",
    description="Runs an AI-powered review over a single code snippet and any optional context files.",
)
def review_code(
    request: Request,
    payload: ReviewRequest,
    principal: Principal = Depends(get_principal),
):
    if not payload.code.strip():
        raise HTTPException(status_code=400, detail="Code cannot be empty.")
    _enforce_payload_limits(payload.code, payload.files, payload.custom_instructions)
    request_id = getattr(request.state, "request_id", "-")
    usage = LLMUsage()
    language = payload.language
    if language == "auto":
        detected = detect_language_impl(payload.code)
        language = detected if detected != "Unknown" else "auto"
    try:
        if USE_MOCK:
            result = get_mock_review(payload.code, language)
        else:
            result, usage = call_groq_review(payload.code, language, payload.files, payload.custom_instructions)
        response = ReviewResponse(**result)
    except HTTPException as exc:
        record_replay(
            request_id=request_id,
            route="/review",
            payload=payload.model_dump() if hasattr(payload, "model_dump") else payload.dict(),
            outcome="error",
            status_code=exc.status_code,
            error=str(exc.detail),
        )
        raise
    except json.JSONDecodeError:
        raise HTTPException(status_code=502, detail=UNREADABLE_REPLY)
    except Exception as e:
        logger.exception("review_code failed")
        record_replay(
            request_id=request_id,
            route="/review",
            payload=payload.model_dump() if hasattr(payload, "model_dump") else payload.dict(),
            outcome="error",
            status_code=500,
            error=str(e)[:2000],
        )
        raise _service_http_exception(e)
    record_audit(
        action="review",
        actor_subject=principal.subject,
        actor_scheme=principal.scheme,
        resource_type="snippet",
        detail={"language": payload.language, "score": response.overall_score, **usage.to_dict()},
        request_id=request_id,
        prompt_tokens=usage.prompt_tokens,
        completion_tokens=usage.completion_tokens,
        cost_usd=usage.cost_usd,
    )
    _record_llm_cost(usage.cost_usd)
    return response


@app.post(
    "/review/batch",
    response_model=List[ReviewResponse],
    tags=["Code Review"],
    summary="Batch review multiple snippets in one call",
)
def review_code_batch(
    request: Request,
    requests: List[ReviewRequest],
    principal: Principal = Depends(get_principal),
):
    if not requests:
        raise HTTPException(status_code=400, detail="Batch cannot be empty.")
    if len(requests) > 20:
        raise HTTPException(status_code=413, detail="Batch size exceeds 20.")
    results: List[ReviewResponse] = []
    for r in requests:
        results.append(review_code(request, r, principal))
    return results


@app.post(
    "/detect-language",
    response_model=DetectLanguageResponse,
    tags=["Code Review"],
    summary="Detect the programming language of a snippet",
)
async def detect_language(request: DetectLanguageRequest):
    lang = detect_language_impl(request.code)
    return DetectLanguageResponse(language=lang)


@app.post("/repo/analyze", response_model=RepositoryIntelligenceResponse)
@app.post("/repo-intelligence", response_model=RepositoryIntelligenceResponse)
def repo_intelligence(request: RepositoryIntelligenceRequest):
    try:
        # client is None if USE_MOCK is true, otherwise we pass the groq client
        groq_client = None if USE_MOCK else client
        sanitized_files = _prepare_repository_files(request.files)
        result = analyze_repository(sanitized_files, USE_MOCK, groq_client)
        return RepositoryIntelligenceResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)


@app.post("/apply-fix", response_model=ApplyFixResponse)
def apply_fix(request: ApplyFixRequest):
    try:
        _enforce_payload_limits(code=request.code)
        groq_client = None if USE_MOCK else client
        result = generate_auto_fix(request.code, request.issue, USE_MOCK, groq_client)
        return ApplyFixResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/architecture", response_model=ArchitectureAnalysisResponse)
@app.post("/architecture/analysis", response_model=ArchitectureAnalysisResponse)
def get_architecture_analysis(request: ArchitectureAnalysisRequest):
    try:
        groq_client = None if USE_MOCK else client
        sanitized_files = _prepare_repository_files(request.files)
        result = analyze_architecture(sanitized_files, request.intelligence, USE_MOCK, groq_client)
        return ArchitectureAnalysisResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/roadmap", response_model=ArchitectureRoadmapResponse)
@app.post("/architecture/roadmap", response_model=ArchitectureRoadmapResponse)
def get_architecture_roadmap(request: ArchitectureAnalysisRequest):
    try:
        groq_client = None if USE_MOCK else client
        sanitized_files = _prepare_repository_files(request.files)
        result = generate_roadmap(sanitized_files, request.intelligence, USE_MOCK, groq_client)
        return ArchitectureRoadmapResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/technical-debt", response_model=TechnicalDebtResponse)
@app.post("/technical-debt", response_model=TechnicalDebtResponse)
def get_technical_debt(request: TechnicalDebtRequest):
    try:
        groq_client = None if USE_MOCK else client
        sanitized_files = _prepare_repository_files(request.files)
        result = analyze_technical_debt(sanitized_files, request.intelligence, USE_MOCK, groq_client)
        return TechnicalDebtResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/traverse", response_model=RepositoryTraversalResponse)
def repo_traverse(request: RepositoryIntelligenceRequest):
    try:
        result = RepositoryTraversal.traverse_repository(_prepare_repository_files(request.files))
        return RepositoryTraversalResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/cross-file", response_model=CrossFileAnalysisResponse)
@app.post("/repo/cross-file-analysis", response_model=CrossFileAnalysisResponse)
def repo_cross_file(request: ChangeImpactRequest): # Using ChangeImpactRequest since it has files & traversal_data
    try:
        files = _prepare_repository_files(request.files)
        result = CrossFileAnalyzer.analyze_cross_file_logic(files, _traversal(files, request.traversal_data))
        return CrossFileAnalysisResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/change-impact", response_model=ChangeImpactResponse)
def repo_change_impact(request: ChangeImpactRequest):
    try:
        files = _prepare_repository_files(request.files)
        result = ChangeImpactAnalyzer.calculate_blast_radius(request.target_file, files, _traversal(files, request.traversal_data))
        return ChangeImpactResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/dead-code", response_model=DeadCodeResponse)
def repo_dead_code(request: ChangeImpactRequest): # Using ChangeImpactRequest for traversal_data
    try:
        files = _prepare_repository_files(request.files)
        result = DeadCodeDetector.detect_dead_code(files, _traversal(files, request.traversal_data))
        return DeadCodeResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/dependency-maps", response_model=DependencyMapResponse)
@app.post("/repo/dependencies", response_model=DependencyMapResponse)
def repo_dependencies(request: ChangeImpactRequest):
    try:
        files = _prepare_repository_files(request.files)
        result = DependencyMapper.generate_dependency_maps(files, _traversal(files, request.traversal_data))
        return DependencyMapResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/root-cause", response_model=RootCauseResponse)
def repo_root_cause(request: RootCauseRequest):
    try:
        files = _prepare_repository_files(request.files)
        result = RootCauseEngine.trace_root_cause(request.issue, files, _traversal(files, None))
        return RootCauseResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/simulate", response_model=SimulationResponse)
def repo_simulate(request: SimulationRequest):
    try:
        files = _prepare_repository_files(request.files)
        result = RepositorySimulator.simulate_scenario(request.scenario, files, _traversal(files, request.traversal_data))
        return SimulationResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/health", response_model=RepositoryHealthResponse)
def repo_health(request: ChangeImpactRequest):
    try:
        files = _prepare_repository_files(request.files)
        result = RepositoryHealthEngine.calculate_health(files, _traversal(files, request.traversal_data))
        return RepositoryHealthResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/memory", response_model=RepositoryMemoryResponse)
@app.post("/repo/v2/memory", response_model=RepositoryMemoryResponse)
def repo_memory(request: RepositoryMemoryRequest):
    try:
        result = RepositoryMemoryEngine.analyze_memory(request.repository_url, _prepare_repository_files(request.files))
        return RepositoryMemoryResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/timeline", response_model=RepositoryTimelineResponse)
@app.post("/repo/v2/timeline", response_model=RepositoryTimelineResponse)
def repo_timeline(request: RepositoryTimelineRequest):
    try:
        result = RepositoryTimelineEngine.generate_timeline(request.repository_url)
        return RepositoryTimelineResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/predict-bugs", response_model=BugPredictionResponse)
@app.post("/repo/bug-prediction", response_model=BugPredictionResponse)
@app.post("/repo/v2/bug-prediction", response_model=BugPredictionResponse)
def repo_bug_prediction(request: BugPredictionRequest):
    try:
        result = BugPredictionEngine.predict_bugs(_prepare_repository_files(request.files))
        return BugPredictionResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/risk-heatmap", response_model=RiskHeatmapResponse)
@app.post("/repo/v2/risk-heatmap", response_model=RiskHeatmapResponse)
def repo_risk_heatmap(request: RiskHeatmapRequest):
    try:
        result = RiskHeatmapEngine.generate_heatmap(_prepare_repository_files(request.files))
        return RiskHeatmapResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/onboarding-plan", response_model=OnboardingAssistantResponse)
@app.post("/repo/onboarding", response_model=OnboardingAssistantResponse)
@app.post("/repo/v2/onboarding", response_model=OnboardingAssistantResponse)
def repo_onboarding(request: OnboardingAssistantRequest):
    try:
        result = OnboardingAssistantEngine.generate_onboarding_plan(_prepare_repository_files(request.files))
        return OnboardingAssistantResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/decision-analysis", response_model=DecisionAnalyzerResponse)
@app.post("/repo/decision-analyzer", response_model=DecisionAnalyzerResponse)
@app.post("/repo/v2/decision-analyzer", response_model=DecisionAnalyzerResponse)
def repo_decision_analyzer(request: DecisionAnalyzerRequest):
    try:
        result = DecisionAnalyzerEngine.analyze_decision(request.question, _prepare_repository_files(request.files))
        return DecisionAnalyzerResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/migration-plan", response_model=MigrationPlannerResponse)
@app.post("/repo/migration-planner", response_model=MigrationPlannerResponse)
@app.post("/repo/v2/migration-planner", response_model=MigrationPlannerResponse)
def repo_migration_planner(request: MigrationPlannerRequest):
    try:
        result = MigrationPlannerEngine.plan_migration(request.migration_goal, _prepare_repository_files(request.files))
        return MigrationPlannerResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/refactoring-simulation", response_model=RefactoringSimulatorResponse)
@app.post("/repo/refactoring-simulator", response_model=RefactoringSimulatorResponse)
@app.post("/repo/v2/refactoring-simulator", response_model=RefactoringSimulatorResponse)
def repo_refactoring_simulator(request: RefactoringSimulatorRequest):
    try:
        result = RefactoringSimulatorEngine.simulate_refactoring(request.scenario, _prepare_repository_files(request.files))
        return RefactoringSimulatorResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/release-readiness", response_model=ReleaseReadinessResponse)
@app.post("/repo/v2/release-readiness", response_model=ReleaseReadinessResponse)
def repo_release_readiness(request: ReleaseReadinessRequest):
    try:
        result = ReleaseReadinessEngine.calculate_readiness(_prepare_repository_files(request.files))
        return ReleaseReadinessResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/engineering-cost", response_model=EngineeringCostResponse)
@app.post("/repo/v2/engineering-cost", response_model=EngineeringCostResponse)
def repo_engineering_cost(request: EngineeringCostRequest):
    try:
        result = EngineeringCostEngine.analyze_cost(_prepare_repository_files(request.files))
        return EngineeringCostResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/bug-intelligence", response_model=BugIntelligenceResponse)
def repo_bug_intelligence(request: BugIntelligenceRequest):
    try:
        result = BugIntelligenceEngine.analyze_repository(_prepare_repository_files(request.files))
        return BugIntelligenceResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/scan", response_model=RepositoryScanResponse)
def repo_scan(request: RepositoryScanRequest):
    try:
        result = RepositoryScanner.scan_repository(_prepare_repository_files(request.files))
        return RepositoryScanResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/failure-propagation", response_model=FailurePropagationResponse)
def repo_failure_propagation(request: FailurePropagationRequest):
    try:
        files = _prepare_repository_files(request.files)
        result = FailurePropagationAnalyzer.analyze_propagation(files, _traversal(files, request.traversal_data))
        return FailurePropagationResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/cross-file-bugs", response_model=CrossFileBugResponse)
def repo_cross_file_bugs(request: CrossFileBugRequest):
    try:
        files = _prepare_repository_files(request.files)
        result = CrossFileBugEngine.analyze_cross_file_issues(files, _traversal(files, request.traversal_data))
        return CrossFileBugResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/trend-analysis", response_model=TrendAnalysisResponse)
def repo_trend_analysis(request: TrendAnalysisRequest):
    try:
        result = TrendAnalyzer.analyze_trends(request.scan_history)
        return TrendAnalysisResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/team-aggregation", response_model=TeamAggregationResponse)
def repo_team_aggregation(request: TeamAggregationRequest):
    try:
        result = TeamAggregator.aggregate_by_team(_prepare_repository_files(request.files), request.team_mapping)
        return TeamAggregationResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

@app.post("/repo/auto-remediation", response_model=AutoRemediationResponse)
def repo_auto_remediation(request: AutoRemediationRequest):
    try:
        result = AutoRemediationEngine.suggest_fixes(_prepare_repository_files(request.files), request.issues)
        return AutoRemediationResponse(**result)
    except Exception as e:
        raise _service_http_exception(e)

def _sse(data: str) -> str:
    """One server-sent event. Each line needs its own `data:` prefix, or the
    line breaks in the reply (and so its code blocks) are lost."""
    return "".join(f"data: {line}\n" for line in data.split("\n")) + "\n"


@app.post("/chat")
async def chat_endpoint(request: ChatRequest):
    """Conversational endpoint with streaming."""
    if USE_MOCK:
        async def mock_stream():
            yield _sse("Demo mode is on, so this is a sample reply and not an answer from the AI model.")
            yield _sse("[DONE]")
        return StreamingResponse(mock_stream(), media_type="text/event-stream")

    if request.is_global_mode:
        system_prompt = "You are CodeSpectra AI Engineering Intelligence Platform V2, an expert AI Tech Lead, Architect, and Engineering Manager. You have access to Repository Intelligence, Bug Prediction, Timeline Memory, Risk Heatmaps, and Engineering Cost metrics."
        safe_intelligence = redact_sensitive_content(json.dumps(request.intelligence)).content
        context_msg = f"Repository Context (Intelligence & Maps):\n{safe_intelligence}\n\nPlease answer the user's advanced engineering question."
    else:
        system_prompt = "You are CodeSpectra AI, an expert programming assistant focusing on the currently viewed code."
        context_msg = f"Code Context:\n{redact_sensitive_content(request.code).content}\n\nReview Issues:\n{json.dumps(request.issues)}"
    
    messages = [{"role": "system", "content": system_prompt}, {"role": "user", "content": context_msg}]
    for msg in request.chat_history:
        messages.append({"role": msg.role, "content": redact_sensitive_content(msg.content).content})
    messages.append({"role": "user", "content": redact_sensitive_content(request.message).content})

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
                    yield _sse(content)
        except Exception:
            logger.warning("chat stream failed", exc_info=True)
            yield _sse("Sorry, the AI model is temporarily unavailable. Please try again.")
        yield _sse("[DONE]")

    return StreamingResponse(generate(), media_type="text/event-stream")
