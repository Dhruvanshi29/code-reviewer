import jwt
from fastapi.routing import APIRoute

import services.auth as auth
from main import app

PUBLIC = {"/", "/health", "/health/deep"}


def test_every_route_rejects_anonymous_callers_when_auth_is_required(client, monkeypatch):
    monkeypatch.setattr(auth, "AUTH_REQUIRED", True)
    checked = 0
    for route in app.routes:
        if not isinstance(route, APIRoute) or route.path in PUBLIC or route.path.endswith("/stream"):
            continue
        path = route.path.replace("{", "").replace("}", "")
        method = next(iter(route.methods))
        assert client.request(method, path, json={}).status_code == 401, f"{method} {route.path} is open"
        checked += 1
    assert checked > 50


def test_health_stays_open_and_bad_tokens_are_rejected_when_auth_is_required(client, monkeypatch):
    monkeypatch.setattr(auth, "AUTH_REQUIRED", True)
    monkeypatch.setattr(auth, "SUPABASE_JWT_SECRET", "test-secret")
    assert client.get("/health").status_code == 200
    bad = {"Authorization": "Bearer not.a.token"}
    assert client.get("/health", headers=bad).status_code == 200
    assert client.post("/review", json={"code": "x"}, headers=bad).status_code == 401

    claims = {"sub": "u1", "aud": "authenticated", "exp": 4102444800}
    for secret, expected in (("test-secret", 200), ("forged", 401)):
        token = jwt.encode(claims, secret, algorithm="HS256")
        headers = {"Authorization": f"Bearer {token}"}
        assert client.post("/detect-language", json={"code": "x = 1"}, headers=headers).status_code == expected


def test_anonymous_use_still_works_by_default(client):
    assert client.post("/detect-language", json={"code": "print(1)"}).status_code == 200
