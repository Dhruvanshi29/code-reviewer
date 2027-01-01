from __future__ import annotations

import base64
import hmac
import json
import logging
import os
import time
from dataclasses import dataclass
from typing import Optional

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

logger = logging.getLogger("codespectra.auth")

# Optional dependency: PyJWT (installed via requirements). Import lazily so
# unit tests that don't touch the auth layer don't fail on import.
try:
    import jwt as pyjwt
    from jwt import PyJWKClient  # type: ignore[attr-defined]
    _HAS_PYJWT = True
except Exception:  # pragma: no cover - handled at call sites
    pyjwt = None  # type: ignore[assignment]
    PyJWKClient = None  # type: ignore[assignment]
    _HAS_PYJWT = False


AUTH_REQUIRED = os.getenv("AUTH_REQUIRED", "false").lower() in ("1", "true", "yes")
STATIC_API_KEYS = {
    key.strip() for key in os.getenv("API_KEYS", "").split(",") if key.strip()
}
SUPABASE_JWT_SECRET = os.getenv("SUPABASE_JWT_SECRET", "")
SUPABASE_JWT_AUD = os.getenv("SUPABASE_JWT_AUDIENCE", "authenticated")
SUPABASE_JWKS_URL = os.getenv("SUPABASE_JWKS_URL", "")
SUPABASE_JWT_ISSUER = os.getenv("SUPABASE_JWT_ISSUER", "")

_bearer_scheme = HTTPBearer(auto_error=False)

# Open even when AUTH_REQUIRED is on: the host's health check has no token.
_PUBLIC_PATHS = {"/", "/health", "/health/deep"}


def _is_public(request: Request) -> bool:
    # Browsers cannot send a token on an EventSource, so progress streams rely on
    # their unguessable id. They only read, and never start AI work.
    # scope["path"], not request.url: that one is built from the caller's Host header.
    path = request.scope["path"]
    return path in _PUBLIC_PATHS or (request.method == "GET" and path.endswith("/stream"))

_jwks_client: Optional["PyJWKClient"] = None
if _HAS_PYJWT and SUPABASE_JWKS_URL:
    try:
        _jwks_client = PyJWKClient(SUPABASE_JWKS_URL)
    except Exception:  # pragma: no cover
        logger.warning("Failed to init Supabase JWKS client", exc_info=True)


@dataclass(frozen=True)
class Principal:
    """Authenticated caller. `anonymous=True` means auth is not enforced."""

    subject: str
    email: Optional[str] = None
    role: str = "user"
    scheme: str = "anonymous"
    anonymous: bool = False


def _decode_unverified(token: str) -> dict:
    """Fallback for when PyJWT is unavailable — decodes the payload without
    signature verification. Only used as a best-effort audit-log hint, never
    for authorization decisions."""
    parts = token.split(".")
    if len(parts) != 3:
        raise ValueError("Malformed JWT")
    padded = parts[1] + "=" * (-len(parts[1]) % 4)
    return json.loads(base64.urlsafe_b64decode(padded.encode()))


def _verify_supabase_jwt(token: str) -> Principal:
    if not _HAS_PYJWT:
        raise HTTPException(status_code=500, detail="JWT verification unavailable (PyJWT not installed).")

    try:
        options = {"require": ["exp"]}
        common_kwargs = {
            "audience": SUPABASE_JWT_AUD if SUPABASE_JWT_AUD else None,
            "issuer": SUPABASE_JWT_ISSUER if SUPABASE_JWT_ISSUER else None,
            "options": options,
        }
        # Strip Nones so PyJWT does not fail its own type checks.
        common_kwargs = {k: v for k, v in common_kwargs.items() if v is not None}

        if _jwks_client is not None:
            signing_key = _jwks_client.get_signing_key_from_jwt(token).key
            payload = pyjwt.decode(token, signing_key, algorithms=["RS256", "ES256"], **common_kwargs)
        elif SUPABASE_JWT_SECRET:
            payload = pyjwt.decode(token, SUPABASE_JWT_SECRET, algorithms=["HS256"], **common_kwargs)
        else:
            raise HTTPException(status_code=500, detail="Auth misconfigured: set SUPABASE_JWT_SECRET or SUPABASE_JWKS_URL.")
    except HTTPException:
        raise
    except pyjwt.ExpiredSignatureError as exc:
        raise HTTPException(status_code=401, detail="Token expired") from exc
    except pyjwt.InvalidTokenError as exc:
        raise HTTPException(status_code=401, detail="Invalid token") from exc
    except Exception as exc:
        logger.warning("JWT decode failed", exc_info=True)
        raise HTTPException(status_code=401, detail="Invalid token") from exc

    subject = str(payload.get("sub") or payload.get("email") or "unknown")
    return Principal(
        subject=subject,
        email=payload.get("email"),
        role=payload.get("role", "user"),
        scheme="supabase_jwt",
    )


def _check_static_api_key(token: str) -> Optional[Principal]:
    """Constant-time comparison against configured API keys."""
    for candidate in STATIC_API_KEYS:
        if hmac.compare_digest(token, candidate):
            return Principal(subject=f"api-key:{candidate[:6]}…", role="service", scheme="api_key")
    return None


async def get_principal(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
) -> Principal:
    """Extract caller identity. When AUTH_REQUIRED is false, missing or invalid
    credentials silently degrade to an anonymous principal so existing clients
    keep working."""
    token = credentials.credentials if credentials else request.headers.get("x-api-key")
    if not token:
        if AUTH_REQUIRED and not _is_public(request):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Missing bearer token",
                headers={"WWW-Authenticate": "Bearer"},
            )
        return Principal(subject="anonymous", scheme="anonymous", anonymous=True)

    static = _check_static_api_key(token)
    if static is not None:
        request.state.principal = static
        return static

    try:
        principal = _verify_supabase_jwt(token)
    except HTTPException:
        if AUTH_REQUIRED and not _is_public(request):
            raise
        # Best-effort identity for audit log even when we can't verify.
        try:
            payload = _decode_unverified(token)
            principal = Principal(
                subject=str(payload.get("sub", "unverified")),
                email=payload.get("email"),
                scheme="unverified_jwt",
                anonymous=True,
            )
        except Exception:
            principal = Principal(subject="anonymous", scheme="anonymous", anonymous=True)

    request.state.principal = principal
    return principal


def require_role(*allowed_roles: str):
    """Dependency factory that enforces a role check on top of get_principal."""

    async def _dep(principal: Principal = Depends(get_principal)) -> Principal:
        if principal.anonymous:
            raise HTTPException(status_code=401, detail="Authentication required")
        if allowed_roles and principal.role not in allowed_roles:
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return principal

    return _dep


def _now_seconds() -> int:  # tiny helper so tests can monkeypatch
    return int(time.time())
