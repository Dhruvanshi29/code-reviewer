"""Double-submit-cookie CSRF middleware.

Guards state-changing routes when the caller is using cookies (browser
session) instead of a bearer token. Bearer-token calls bypass CSRF since they
are immune to CSRF by design.

Enable with CSRF_PROTECTION=1.
"""
from __future__ import annotations

import hmac
import logging
import os
import secrets
from typing import Callable

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

logger = logging.getLogger("codespectra.csrf")


CSRF_ENABLED = os.getenv("CSRF_PROTECTION", "0").lower() in ("1", "true", "yes")
CSRF_COOKIE = os.getenv("CSRF_COOKIE_NAME", "csrf_token")
CSRF_HEADER = os.getenv("CSRF_HEADER_NAME", "X-CSRF-Token")
CSRF_SAFE_METHODS = {"GET", "HEAD", "OPTIONS", "TRACE"}


def _issue_token() -> str:
    return secrets.token_urlsafe(32)


class CSRFMiddleware(BaseHTTPMiddleware):
    """Rejects unsafe requests unless header matches cookie or Authorization
    Bearer is present."""

    async def dispatch(self, request: Request, call_next: Callable):
        if not CSRF_ENABLED:
            return await call_next(request)

        response = None
        cookie_token = request.cookies.get(CSRF_COOKIE)

        if request.method not in CSRF_SAFE_METHODS:
            auth = request.headers.get("authorization", "")
            api_key = request.headers.get("x-api-key")
            has_bearer = auth.lower().startswith("bearer ") or bool(api_key)
            # CSRF is only relevant when a browser automatically attaches
            # credential cookies. Anonymous and bearer-token requests do not
            # need a double-submit token.
            has_cookie_credentials = any(name != CSRF_COOKIE for name in request.cookies)
            if not has_bearer and has_cookie_credentials:
                header_token = request.headers.get(CSRF_HEADER, "")
                if not cookie_token or not header_token or not hmac.compare_digest(cookie_token, header_token):
                    return JSONResponse(
                        status_code=403,
                        content={"detail": "CSRF check failed"},
                    )

        response = await call_next(request)

        if not cookie_token:
            token = _issue_token()
            response.set_cookie(
                key=CSRF_COOKIE,
                value=token,
                httponly=False,  # frontend must read it back into the header
                secure=os.getenv("CSRF_COOKIE_SECURE", "true").lower() != "false",
                samesite=os.getenv("CSRF_COOKIE_SAMESITE", "lax").lower(),
                max_age=60 * 60 * 8,
                path="/",
            )
        return response
