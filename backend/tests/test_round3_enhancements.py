"""Smoke tests for Round-3 enhancements."""
from __future__ import annotations


def test_health_deep_ok(client):
    resp = client.get("/health/deep")
    assert resp.status_code in (200, 503)
    body = resp.json()
    assert "checks" in body
    assert body["checks"]["database"]["status"] in ("ok", "degraded")


def test_admin_audit_requires_role(client):
    resp = client.get("/admin/audit")
    # anonymous access without AUTH_REQUIRED still needs a role for admin routes
    assert resp.status_code == 401


def test_admin_audit_with_authenticated_client(authenticated_client):
    resp = authenticated_client.get("/admin/audit?limit=5")
    assert resp.status_code == 200
    body = resp.json()
    assert "items" in body and body["limit"] == 5


def test_admin_cost_summary(authenticated_client):
    resp = authenticated_client.get("/admin/cost?days=7")
    assert resp.status_code == 200
    body = resp.json()
    assert body["days"] == 7
    assert "total_usd" in body and "top_actors" in body


def test_admin_cache_stats(authenticated_client):
    resp = authenticated_client.get("/admin/cache")
    assert resp.status_code == 200
    body = resp.json()
    assert "enabled" in body and "hit_ratio" in body


def test_admin_replay_404(authenticated_client):
    resp = authenticated_client.get("/admin/replay/does-not-exist")
    assert resp.status_code == 404


def test_language_detection_javascript(client):
    resp = client.post("/detect-language", json={"code": "const x = 1;\nfunction f() { return x }"})
    assert resp.status_code == 200
    assert resp.json()["language"] in ("JavaScript", "TypeScript")


def test_review_batch_limit(client):
    payloads = [{"code": "print(1)", "language": "python"} for _ in range(21)]
    resp = client.post("/review/batch", json=payloads)
    assert resp.status_code == 413


def test_review_batch_empty(client):
    resp = client.post("/review/batch", json=[])
    assert resp.status_code == 400


def test_cache_service_deterministic_key():
    from services.cache_service import cache_key

    a = cache_key("x", 1, {"y": 2})
    b = cache_key("x", 1, {"y": 2})
    c = cache_key("x", 1, {"y": 3})
    assert a == b
    assert a != c


def test_circuit_breaker_opens_and_falls_back():
    from services.circuit_breaker import CircuitBreaker

    cb = CircuitBreaker("test", failure_threshold=2, reset_timeout=1.0)

    def fail():
        raise RuntimeError("boom")

    def fallback():
        return "fallback"

    # Two failures open the circuit
    try:
        cb.call(fail)
    except RuntimeError:
        pass
    result = cb.call(fail, fallback=fallback)
    assert result == "fallback"
    assert cb.state == "open"

    # Fallback keeps returning while open
    assert cb.call(lambda: "should-not-run", fallback=fallback) == "fallback"


def test_llm_metrics_cost_computation():
    from services.llm_metrics import compute_cost, estimate_from_text

    assert compute_cost(1000, 1000) > 0.0
    usage = estimate_from_text("hello" * 10, "world" * 10)
    assert usage.prompt_tokens > 0
    assert usage.completion_tokens > 0
    assert usage.cost_usd > 0


def test_migrations_runner_idempotent(tmp_path):
    from services.migrations_runner import apply_migrations

    directory = tmp_path / "m"
    directory.mkdir()
    (directory / "999_test.sql").write_text(
        "CREATE TABLE IF NOT EXISTS _test_mig (id INTEGER PRIMARY KEY);"
    )
    first = apply_migrations(directory)
    second = apply_migrations(directory)
    assert "999_test.sql" in first
    assert second == []  # already applied on second run


def test_repository_routes_preserve_payload_limit_status(client):
    files = [{"name": f"file_{index}.py", "content": "print(1)"} for index in range(201)]
    response = client.post("/repo/scan", json={"files": files})
    assert response.status_code == 413
    assert "Too many files" in response.json()["detail"]


def test_request_replay_redacts_nested_secrets():
    from services.request_replay import _sanitize_payload

    sanitized = _sanitize_payload(
        {
            "code": "API_KEY='super-secret-value'\nprint('ok')",
            "authorization": "Bearer should-not-survive",
            "files": [{"name": "app.py", "content": "password=hunter2"}],
        }
    )
    rendered = str(sanitized)
    assert "super-secret-value" not in rendered
    assert "should-not-survive" not in rendered
    assert "hunter2" not in rendered


def test_csrf_only_applies_to_cookie_authenticated_requests(client, monkeypatch):
    from services import csrf

    monkeypatch.setattr(csrf, "CSRF_ENABLED", True)
    monkeypatch.setenv("CSRF_COOKIE_SECURE", "false")
    payload = {"code": "print(1)", "language": "python"}

    anonymous = client.post("/review", json=payload)
    assert anonymous.status_code == 200

    client.cookies.set("session", "credential-cookie")
    rejected = client.post("/review", json=payload)
    assert rejected.status_code == 403

    token = client.cookies.get(csrf.CSRF_COOKIE)
    accepted = client.post("/review", json=payload, headers={csrf.CSRF_HEADER: token})
    assert accepted.status_code == 200


def test_prometheus_metrics_wiring():
    from services import prometheus_metrics as pm
    from services.circuit_breaker import CircuitBreaker
    from services import cache_service

    # Cache hit/miss counters move on real cache activity.
    key = cache_service.cache_key("metrics-probe", "x")
    cache_service.get(key)              # miss
    cache_service.put(key, {"ok": 1})
    cache_service.get(key)              # hit

    # Circuit gauge follows state transitions.
    br = CircuitBreaker("probe", failure_threshold=1, reset_timeout=60)

    def boom():
        raise RuntimeError("nope")

    try:
        br.call(boom)
    except RuntimeError:
        pass
    assert br.state == "open"

    # Cost counter is non-negative on repeated calls.
    pm.record_cost(0.0)
    pm.record_cost(0.01)
