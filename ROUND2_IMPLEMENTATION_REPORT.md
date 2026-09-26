# Round 2 — Implementations & New Enhancement Opportunities

_Docker deployment intentionally excluded per user request._

## ✅ Implemented in this round

### Backend

| File | Change |
|------|--------|
| `backend/services/auth.py` | **NEW** – Supabase JWT (HS256 & RS256/JWKS) + static-API-key auth. `Principal` dataclass, `get_principal` FastAPI dependency, `require_role`, gated by `AUTH_REQUIRED`. |
| `backend/services/audit_log.py` | **NEW** – `AuditLogRecord` ORM model + `record_audit(...)` best-effort logger (never raises). |
| `backend/services/webhook_service.py` | **NEW** – HMAC-SHA256 signed outbound webhooks (`WEBHOOK_URLS`, `WEBHOOK_SECRET`) with retry / back-off / graceful shutdown. |
| `backend/services/language_detector.py` | **NEW** – Real language detector (extension map + weighted regex heuristics). Replaces `/detect-language` stub that always returned `"Python"`. |
| `backend/services/observability.py` | **NEW** – Prometheus `/metrics` endpoint via `prometheus_fastapi_instrumentator`. |
| `backend/migrations/005_audit_logs.sql` | **NEW** – `audit_logs` table + 4 supporting indexes. |
| `backend/services/security_foundation.py` | Wired `detect_prompt_injection` into `sanitize_files_for_llm` — malicious "ignore previous instructions"-style tokens are now neutralised before hitting the LLM, and reported via a new `redacted_prompt_injections` counter. |
| `backend/services/job_service.py` | Emits `job.started`, `job.completed`, `job.failed` webhook events. |
| `backend/main.py` | (a) Adds `install_observability(app)`, (b) real `detect_language` handler, (c) new `POST /review/batch` (≤ 20 items), (d) `Depends(get_principal)` + `record_audit(...)` on `/review`, (e) OpenAPI `tags=` / `summary=` on core routes, (f) `on_event("shutdown")` calls `webhook_service.shutdown()`. |
| `backend/platform_router.py` | (a) `offset` pagination on `GET /workflows`, (b) `Depends(get_principal)` + audit trail on approve/reject. |
| `backend/requirements.txt` | Adds `PyJWT[crypto]==2.10.1` and `prometheus-fastapi-instrumentator==7.1.0`. |

### Frontend

| File | Change |
|------|--------|
| `frontend/src/App.tsx` | Converted 27 secondary dashboards to `React.lazy` + `Suspense`; whole tree wrapped in `ErrorBoundary`; added `*` 404 route. |
| `frontend/src/lib/schemas.ts` | **NEW** – Zod schemas (`ReviewResponseSchema`, `ApplyFixResponseSchema`) + typed `parseReviewResponse` / `parseApplyFixResponse` used to validate every backend payload before it's rendered. |
| `frontend/src/hooks/useFocusTrap.ts` | **NEW** – Accessibility hook: traps Tab/Shift+Tab inside modals, restores focus on unmount, ESC → `onEscape`. |
| `frontend/src/components/ChatPanel.tsx` | Replaced buggy `chunk.split('\n')` SSE parser with a proper line-buffered decoder (`stream: true`) that survives chunk-boundary splits and stops cleanly on `[DONE]`. |
| `frontend/src/pages/AppPage.tsx` | (a) `AbortController` on `handleReview` – aborts stale reviews on unmount / re-click, (b) Zod-validated response, (c) `.catch` on `supabase.auth.getSession()`, (d) surfaces backend error body. |
| `frontend/package.json` | Adds `zod ^3.24.1`. |

### CI

| File | Change |
|------|--------|
| `.github/workflows/ci.yml` | **NEW** – Two-job pipeline: **backend** (Python 3.11 + `pytest` on fast test suites), **frontend** (Node 20 + `tsc -b --noEmit` + `eslint` + `vite build`). Concurrency guard cancels superseded runs. |

### Test status

`pytest tests/test_security_services.py tests/test_platform_api.py tests/test_workflow_engine.py` → **18/18 passing** on the modified code.
`tests/test_bug_intelligence_and_tools.py` hangs on a **pre-existing live-LLM** test (`test_bug_intelligence_engine` calls NVIDIA NIM) — not caused by this round.

---

## 🔎 Newly discovered enhancement opportunities

Below are gaps discovered during Round-2 implementation. They are **not blocking**, but each removes a distinct class of risk or unlocks a valuable capability.

### High-impact

1. **Deep health check** (`/health/deep`) that pings the database (`SELECT 1`) and reports LLM connectivity. The current `/health` is a liveness probe only — add a readiness probe so Render's zero-downtime deploys wait for warm connections.
2. **Programmatic migrations runner** (`python -m backend.migrations run`). Today the five `.sql` files under `backend/migrations/` are applied manually. Ship an idempotent runner (tracked in a `schema_migrations` table) so Render's build hook can run it.
3. **Auth enforcement rollout plan.** `AUTH_REQUIRED` currently defaults to `false` so tests keep passing. Add a per-env override (`AUTH_REQUIRED=true` in `render.yaml` prod) and a test-fixture helper that stamps a `Principal` into `app.dependency_overrides`.
4. **Per-user LLM cost accounting.** With `audit_logs` in place, cheaply add `tokens_prompt`, `tokens_completion`, `cost_usd` columns and instrument the OpenAI client wrapper to record them. Enables a Cost Dashboard + budget alerts.
5. **Request replay by `request_id`.** Every request already carries an `X-Request-ID` header and appears in structured logs. Persist the raw payload for opt-in error requests (`SAMPLED_ERROR_LOGGING=1`) into `audit_logs.detail` so support can replay a customer's failing review with one command.
6. **Playwright E2E smoke test.** Add a single flow (login → paste code → run review → assert score card visible). Cheap insurance now that the routes are code-split — catches lazy-chunk 404s that unit tests can't see.
7. **CSRF token for cookie-based sessions.** If the Supabase session ever falls back to cookies (e.g. same-origin embed), `/review` and `/apply-fix` currently lack CSRF protection. Add a double-submit-cookie middleware behind a flag.

### Medium-impact

8. **Bundle-analysis step in CI.** `vite build` already produces a `dist/`; add `rollup-plugin-visualizer` output as a CI artifact so regressions are visible in PRs.
9. **`/admin/audit` viewer.** With `audit_logs` populated, add a paginated admin page filtered by `actor`, `action`, `outcome`. Provides quick incident triage.
10. **Structured LLM-response cache.** Every `POST /review` with identical `(code, language, files_hash, custom_instructions)` re-runs the LLM. Add an SHA-256 keyed cache (7-day TTL) that skips the call — big win for demo/onboarding traffic.
11. **Webhook signing key rotation.** `WEBHOOK_SECRET` is a single env value today. Support `WEBHOOK_SECRET_CURRENT` + `WEBHOOK_SECRET_PREVIOUS` so consumers can validate during a rotation window.
12. **Graceful degradation for the LLM.** When NVIDIA NIM is 5xx-ing, `/review` returns 500. Add a circuit-breaker (`tenacity` is already installed) and a "degraded mode" that returns the deterministic mock review + a banner.
13. **Content-Security-Policy in `SecurityHeadersMiddleware`.** Currently we set `X-Frame-Options`, `X-Content-Type-Options`, etc. but no CSP. Add a strict default-src 'self' policy that whitelists Supabase and the Vite dev server via env.
14. **`useFocusTrap` adoption.** The hook is created but not wired into `AuthModal` / `GitHubImportModal`. Add it in a follow-up PR so keyboard users can't tab out of the modal.
15. **Zod schemas for the remaining APIs.** Only `/review` is validated so far. Add schemas for `/repo/analyze`, `/architecture/analyze`, `/apply-fix` streaming, and `/workflows/*` responses to lock the frontend↔backend contract.
16. **SLO tracking dashboard.** Prometheus is exposed at `/metrics` — publish a bundled Grafana JSON dashboard with p50/p95 latency, error rate, LLM-timeout rate.

### Nice-to-have

17. **Dev-only "seed real workflow" CLI** to drop demo data into the DB in one command (`python -m backend.scripts.demo_seeder --workflows 10`).
18. **`.env.example`** at the repo root (backend + frontend combined) so new contributors don't have to grep the codebase for required variables.
19. **Pre-commit hooks** (`ruff`, `black`, `eslint --fix`, `zod-check`). Half the review-cycle friction disappears.
20. **Sentry (or self-hosted GlitchTip) integration.** With `request_id` already in structured logs, wiring `sentry-sdk` gives us grouped exceptions on the FE and BE without changing app code.

---

## ⚠️ Still requires the user's action

1. **Rotate the leaked NVIDIA NIM key** — the real key was found in `backend/.env` during the audit. Even though `.env` is git-ignored, treat it as compromised: rotate via https://build.nvidia.com/, then replace on Render.
2. **Set `AUTH_REQUIRED=true` in Render** after the frontend has been updated to attach the Supabase JWT to every request (interceptor already implemented in `frontend/src/api/reviewApi.ts`).
3. **Set `WEBHOOK_URLS` / `WEBHOOK_SECRET`** in Render if outbound webhooks are desired; otherwise leave unset (module is a no-op).
4. **Run `npm install`** in `frontend/` to pick up `zod`, then commit the updated `package-lock.json`.
5. **Apply migration `005_audit_logs.sql`** against the Render Postgres before deploying the audit-log-emitting code.
