from __future__ import annotations

import os
import re
import time
import uuid
from collections import defaultdict, deque
from typing import Callable

from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import ValidationError
from starlette.middleware.base import BaseHTTPMiddleware


# Checked against scope["path"]: request.url is built from the caller's Host header.
# Bypass rate-limit for docs, health, and CORS preflight only.
_RATE_LIMIT_BYPASS_PATHS = {"/docs", "/redoc", "/openapi.json", "/health", "/health/deep", "/metrics"}

# Patterns used to redact secret-looking substrings from error messages before
# they are returned to callers or logged externally.
_ERROR_REDACTION_PATTERNS = [
    re.compile(r"(?i)(api[_-]?key|secret|token|password|passwd|passphrase|authorization)\s*[:=]\s*[^\s,;]+"),
    re.compile(r"\bnvapi-[A-Za-z0-9_-]{20,}"),
    re.compile(r"\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}"),
    re.compile(r"\bgh[pousr]_[A-Za-z0-9]{20,}"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}"),
    re.compile(r"(?i)(?:postgres|postgresql|mysql|mongodb(?:\+srv)?|redis)://[^\s]+"),
]


def _build_csp() -> str:
    """Compose the Content-Security-Policy header.

    * API-only responses: locked-down default policy.
    * For the frontend (Vite build served elsewhere) we allow overrides via
      CSP_CONNECT_SRC / CSP_IMG_SRC / CSP_STYLE_SRC env vars so ops can
      whitelist Supabase, Sentry, GitHub, etc. without a code change.
    """
    connect = os.getenv("CSP_CONNECT_SRC", "'self'")
    img = os.getenv("CSP_IMG_SRC", "'self' data:")
    style = os.getenv("CSP_STYLE_SRC", "'self' 'unsafe-inline'")
    script = os.getenv("CSP_SCRIPT_SRC", "'self'")
    font = os.getenv("CSP_FONT_SRC", "'self' data:")
    return (
        "default-src 'self'; "
        "frame-ancestors 'none'; "
        "base-uri 'none'; "
        "object-src 'none'; "
        f"connect-src {connect}; "
        f"img-src {img}; "
        f"style-src {style}; "
        f"script-src {script}; "
        f"font-src {font}"
    )


_CSP_HEADER = _build_csp()


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next: Callable):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), payment=()"
        response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains; preload"
        response.headers["Cross-Origin-Opener-Policy"] = "same-origin"
        response.headers["Cross-Origin-Resource-Policy"] = "same-site"
        response.headers["Content-Security-Policy"] = _CSP_HEADER
        return response


class BodySizeLimitMiddleware:
    """Refuse an oversized request before it is parsed or stored."""

    def __init__(self, app, max_bytes: int):
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] in ("GET", "HEAD", "OPTIONS"):
            return await self.app(scope, receive, send)
        # Counted as it arrives: Content-Length can be missing.
        body, more = bytearray(), True
        while more:
            message = await receive()
            if message["type"] != "http.request":
                return
            body += message.get("body", b"")
            more = message.get("more_body", False)
            if len(body) > self.max_bytes:
                response = JSONResponse(status_code=413, content={"detail": "The request is too large."})
                return await response(scope, receive, send)

        sent = False

        async def replay():
            nonlocal sent
            if sent:
                return await receive()
            sent = True
            return {"type": "http.request", "body": bytes(body), "more_body": False}

        await self.app(scope, replay, send)


class RequestIDMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next: Callable):
        rid = request.headers.get("X-Request-ID") or uuid.uuid4().hex
        request.state.request_id = rid
        response = await call_next(request)
        response.headers["X-Request-ID"] = rid
        return response


def _client_identity(request: Request) -> str:
    # Proxy headers are caller-controlled unless the deployment explicitly
    # guarantees that a trusted proxy overwrites them.
    trust_proxy = os.getenv("TRUST_PROXY_HEADERS", "false").lower() in ("1", "true", "yes")
    if trust_proxy:
        forwarded = request.headers.get("x-forwarded-for")
        if forwarded:
            return forwarded.split(",")[0].strip() or "unknown"
        real_ip = request.headers.get("x-real-ip")
        if real_ip:
            return real_ip.strip()
    return request.client.host if request.client else "unknown"


class InMemoryRateLimiter(BaseHTTPMiddleware):
    def __init__(self, app, max_requests: int = 120, window_seconds: int = 60):
        super().__init__(app)
        self.max_requests = max(1, int(max_requests))
        self.window_seconds = max(1, int(window_seconds))
        self.buckets: dict[str, deque[float]] = defaultdict(deque)
        # Cap total tracked clients to avoid unbounded memory growth from
        # attackers spoofing X-Forwarded-For.
        self._max_buckets = 10_000

    async def dispatch(self, request: Request, call_next: Callable):
        if request.method == "OPTIONS" or request.scope["path"] in _RATE_LIMIT_BYPASS_PATHS:
            return await call_next(request)
        client_key = _client_identity(request)
        bucket = self.buckets[client_key]
        now = time.time()
        while bucket and now - bucket[0] > self.window_seconds:
            bucket.popleft()
        if len(bucket) >= self.max_requests:
            retry_after = int(self.window_seconds - (now - bucket[0])) + 1
            return JSONResponse(
                status_code=429,
                content={"detail": "Rate limit exceeded"},
                headers={"Retry-After": str(max(1, retry_after))},
            )
        bucket.append(now)
        if len(self.buckets) > self._max_buckets:
            # Drop the oldest half of buckets; simple bounded eviction.
            for key in list(self.buckets.keys())[: self._max_buckets // 2]:
                self.buckets.pop(key, None)
        return await call_next(request)


def scrub_error_message(message: str) -> str:
    if not message:
        return "Internal server error"
    redacted = message
    for pattern in _ERROR_REDACTION_PATTERNS:
        redacted = pattern.sub("[REDACTED]", redacted)
    # Length cap: prevent stack-trace-style leaks in responses.
    if len(redacted) > 500:
        redacted = redacted[:500] + "…"
    return redacted


def validation_exception_response(exc: ValidationError) -> JSONResponse:
    return JSONResponse(status_code=422, content={"detail": exc.errors(include_context=False, include_input=False, include_url=False)})


def http_exception_response(exc: HTTPException) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})
