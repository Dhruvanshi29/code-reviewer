from __future__ import annotations

import hashlib
import hmac
import json
import logging
import os
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Optional

import httpx

logger = logging.getLogger("codespectra.webhooks")

WEBHOOK_URLS = [u.strip() for u in os.getenv("WEBHOOK_URLS", "").split(",") if u.strip()]
# Primary and (optional) previous secret support seamless key rotation: consumers
# accept a signature that matches either key, so we sign with `WEBHOOK_SECRET`
# and additionally send `X-CodeSpectra-Signature-Previous` when a previous key
# is configured (during the rotation window).
WEBHOOK_SECRET = os.getenv("WEBHOOK_SECRET", "") or os.getenv("WEBHOOK_SECRET_CURRENT", "")
WEBHOOK_SECRET_PREVIOUS = os.getenv("WEBHOOK_SECRET_PREVIOUS", "")
WEBHOOK_TIMEOUT_SECONDS = float(os.getenv("WEBHOOK_TIMEOUT_SECONDS", "5"))
WEBHOOK_MAX_ATTEMPTS = int(os.getenv("WEBHOOK_MAX_ATTEMPTS", "3"))

_executor = ThreadPoolExecutor(max_workers=4, thread_name_prefix="webhook")
_stop = threading.Event()


def _sign_with(secret: str, body: bytes) -> str:
    return hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()


def _sign(body: bytes) -> str:
    return _sign_with(WEBHOOK_SECRET, body)


def _deliver(url: str, body: bytes, headers: dict[str, str]) -> None:
    for attempt in range(1, WEBHOOK_MAX_ATTEMPTS + 1):
        if _stop.is_set():
            return
        try:
            with httpx.Client(timeout=WEBHOOK_TIMEOUT_SECONDS) as client:
                response = client.post(url, content=body, headers=headers)
            if 200 <= response.status_code < 300:
                return
            logger.warning("Webhook %s returned %s (attempt %d)", url, response.status_code, attempt)
        except Exception as exc:
            logger.warning("Webhook %s failed on attempt %d: %s", url, attempt, exc)
        # Exponential backoff between attempts.
        time.sleep(min(2 ** attempt, 30))
    logger.error("Webhook %s exhausted %d attempts", url, WEBHOOK_MAX_ATTEMPTS)


def emit_event(event_type: str, payload: dict[str, Any], resource_id: Optional[str] = None) -> None:
    """Fire-and-forget webhook dispatch. Never raises."""
    if not WEBHOOK_URLS:
        return
    envelope = {
        "event": event_type,
        "resource_id": resource_id,
        "timestamp": time.time(),
        "data": payload,
    }
    body = json.dumps(envelope, default=str).encode("utf-8")
    headers = {
        "Content-Type": "application/json",
        "X-CodeSpectra-Event": event_type,
    }
    if WEBHOOK_SECRET:
        headers["X-CodeSpectra-Signature"] = f"sha256={_sign(body)}"
    if WEBHOOK_SECRET_PREVIOUS:
        headers["X-CodeSpectra-Signature-Previous"] = f"sha256={_sign_with(WEBHOOK_SECRET_PREVIOUS, body)}"
    for url in WEBHOOK_URLS:
        _executor.submit(_deliver, url, body, headers)


def shutdown() -> None:
    _stop.set()
    _executor.shutdown(wait=False)
