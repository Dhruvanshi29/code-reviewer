"""LLM access for every engine.

`client` looks like an OpenAI client (`client.chat.completions.create(...)`) but
adds what production needs:

* each API key is paired with its own base URL and model, so a Groq key is
  never sent to NVIDIA's endpoint;
* if a model has been retired, another model the same key can use is picked;
* if a provider is down or its key is rejected, the next configured one is tried.

When nothing works it raises `LLMUnavailableError`, which the API reports as a
503. Engines must not replace that with invented results.
"""
from __future__ import annotations

import json
import logging
import os
import re
import threading
import time
from collections import deque
from dataclasses import dataclass, field
from types import SimpleNamespace
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger("codespectra.llm")

NVIDIA_URL = "https://integrate.api.nvidia.com/v1"
GROQ_URL = "https://api.groq.com/openai/v1"
NVIDIA_MODEL = "nvidia/nemotron-3.5-lightning-30b-a3b"
GROQ_MODEL = "openai/gpt-oss-120b"

REQUEST_TIMEOUT_SECONDS = float(os.getenv("LLM_TIMEOUT_SECONDS", "90"))
DEFAULT_MAX_TOKENS = int(os.getenv("LLM_MAX_TOKENS", "8192"))
# Limits by IP address can be dodged by faking the address, so spending is capped
# here, where every AI call passes. Counted per server process.
MAX_CALLS_PER_HOUR = max(1, int(os.getenv("LLM_MAX_CALLS_PER_HOUR", "300")))
# Reasoning made reviews about five times slower for the same main findings.
REASONING_ENABLED = os.getenv("LLM_REASONING", "false").lower() in ("1", "true", "yes")

# Used only to choose a replacement when the configured model is gone.
_PREFERRED_MODELS = ("gpt-oss-120b", "nemotron-3.5-lightning", "qwen", "glm", "nemotron", "llama", "gpt-oss")
_NOT_CHAT_MODELS = re.compile(
    r"embed|guard|safety|whisper|tts|orpheus|rerank|retriever|translate|clip|pii|detector|reward|decision|cosmos|vision|-vl",
    re.IGNORECASE,
)


class LLMUnavailableError(RuntimeError):
    """No configured LLM provider could answer."""


def _env(name: str) -> str:
    # Dashboards keep pasted text as is, so drop a `NAME=` prefix and quotes.
    value = (os.getenv(name) or "").strip().removeprefix(f"{name}=").strip("\"' ")
    placeholder = value.lower().startswith(("your-", "mock-", "changeme"))
    return "" if placeholder else value


@dataclass
class _Provider:
    name: str
    api_key: str
    base_url: str
    model: str
    retired: set = field(default_factory=set)
    discovered: Optional[List[str]] = None
    _client: Any = None

    @property
    def client(self) -> Any:
        if self._client is None:
            from openai import OpenAI

            self._client = OpenAI(
                base_url=self.base_url,
                api_key=self.api_key,
                timeout=REQUEST_TIMEOUT_SECONDS,
                max_retries=1,
            )
        return self._client

    def discover(self) -> List[str]:
        """Chat models this key can use, best replacement first."""
        if self.discovered is None:
            ids = [m.id for m in self.client.models.list().data if not _NOT_CHAT_MODELS.search(m.id)]

            def rank(model_id: str) -> int:
                hits = [i for i, name in enumerate(_PREFERRED_MODELS) if name in model_id.lower()]
                return hits[0] if hits else len(_PREFERRED_MODELS)

            self.discovered = sorted(ids, key=rank)
        return self.discovered


def _provider(name: str, api_key: str, base_url: str, model: str) -> _Provider:
    # The key prefix is authoritative when the URL is unset or belongs to the
    # other known vendor.
    if base_url in ("", NVIDIA_URL, GROQ_URL):
        if api_key.startswith("nvapi-"):
            base_url = NVIDIA_URL
        elif api_key.startswith("gsk_"):
            base_url = GROQ_URL
    base_url = base_url or (GROQ_URL if name == "groq" else NVIDIA_URL)
    model = model or (GROQ_MODEL if base_url == GROQ_URL else NVIDIA_MODEL)
    return _Provider(name, api_key, base_url, model)


def load_providers() -> List[_Provider]:
    providers: List[_Provider] = []
    seen = set()
    for name in ("nvidia", "llm", "groq"):
        prefix = name.upper()
        key = _env(f"{prefix}_API_KEY")
        if not key:
            continue
        provider = _provider(name, key, _env(f"{prefix}_BASE_URL").rstrip("/"), _env(f"{prefix}_MODEL"))
        identity = (provider.api_key, provider.base_url, provider.model)
        if identity not in seen:
            seen.add(identity)
            providers.append(provider)
    return providers


PROVIDERS = load_providers()


def _resolve_use_mock() -> bool:
    explicit = os.getenv("USE_MOCK")
    if explicit is not None and explicit.strip():
        return explicit.strip().lower() in ("1", "true", "yes")
    return not PROVIDERS


# The single source of truth for mock mode. Every engine imports this one.
USE_MOCK = _resolve_use_mock()

DEFAULT_LLM_MODEL = PROVIDERS[0].model if PROVIDERS else NVIDIA_MODEL
DEFAULT_GROQ_MODEL = DEFAULT_LLM_MODEL


def _is_model_error(exc: Exception) -> bool:
    status = getattr(exc, "status_code", None)
    text = str(exc).lower()
    if status == 404:
        return True
    return status in (400, 403) and "model" in text and any(
        word in text
        for word in ("decommission", "not found", "does not exist", "not supported", "deprecated", "no access", "blocked")
    )


class _FailoverCompletions:
    def __init__(self, providers: List[_Provider]) -> None:
        self._providers = providers
        self._lock = threading.Lock()
        self._calls: deque[float] = deque()
        self.last_error: Optional[str] = None
        self.last_model: Optional[str] = None

    def _count_call(self) -> None:
        now = time.monotonic()
        with self._lock:
            while self._calls and now - self._calls[0] >= 3600:
                self._calls.popleft()
            if len(self._calls) >= MAX_CALLS_PER_HOUR:
                logger.error("Hourly AI call limit reached (%s)", MAX_CALLS_PER_HOUR)
                raise LLMUnavailableError("The AI has reached its limit for this hour. Please try again later.")
            self._calls.append(now)

    def _candidates(self, provider: _Provider):
        if provider.model not in provider.retired:
            yield provider.model
        # Only reached when the configured model was rejected.
        try:
            replacements = provider.discover()
        except Exception as exc:
            logger.warning("Could not list models for %s: %s", provider.name, type(exc).__name__)
            return
        for model in [m for m in replacements if m not in provider.retired][:3]:
            yield model

    def create(self, *, model: Optional[str] = None, **kwargs: Any) -> Any:
        # `model` is accepted for OpenAI compatibility; each provider uses its own.
        kwargs.setdefault("max_tokens", DEFAULT_MAX_TOKENS)
        for provider in self._providers:
            for candidate in self._candidates(provider):
                options = dict(kwargs)
                # Only NVIDIA enforces a full shape on every model.
                if provider.base_url != NVIDIA_URL and options.get("response_format", {}).get("type") == "json_schema":
                    options["response_format"] = {"type": "json_object"}
                if not REASONING_ENABLED and "nemotron" in candidate:
                    options.setdefault("extra_body", {"chat_template_kwargs": {"enable_thinking": False}})
                self._count_call()
                try:
                    response = provider.client.chat.completions.create(model=candidate, **options)
                except Exception as exc:
                    self.last_error = f"{provider.name}: {type(exc).__name__}"
                    logger.warning("LLM call failed provider=%s model=%s error=%s",
                                   provider.name, candidate, type(exc).__name__)
                    if _is_model_error(exc):
                        with self._lock:
                            provider.retired.add(candidate)
                        continue
                    break
                if not kwargs.get("stream") and not (response.choices and response.choices[0].message.content):
                    self.last_error = f"{provider.name}: empty response"
                    logger.warning("LLM returned no content provider=%s model=%s", provider.name, candidate)
                    break
                self.last_error = None
                self.last_model = candidate
                return response
        raise LLMUnavailableError("The AI model is temporarily unavailable. Please try again shortly.")


_completions = _FailoverCompletions(PROVIDERS)
client = SimpleNamespace(chat=SimpleNamespace(completions=_completions))


def llm_status() -> Dict[str, Any]:
    """Non-secret summary for the readiness probe."""
    if USE_MOCK:
        return {"status": "mock"}
    if not PROVIDERS:
        return {"status": "unconfigured"}
    return {
        "status": "degraded" if _completions.last_error else "configured",
        "providers": [p.name for p in PROVIDERS],
        "model": _completions.last_model or DEFAULT_LLM_MODEL,
        "last_error": _completions.last_error,
    }


def reply_format(model: Any) -> Dict[str, Any]:
    """Make the AI answer in exactly the shape of this response model. Asking in
    the prompt is not enough: on big projects it writes an essay instead."""
    return {"type": "json_schema", "json_schema": {"name": model.__name__, "schema": model.model_json_schema()}}


def extract_json_payload(content: Optional[str]) -> Dict[str, Any]:
    """Pull the JSON object out of a model reply, tolerating reasoning prefixes,
    code fences and trailing text. Returns {} when there is none."""
    if not content:
        return {}
    text = re.sub(r"<think>.*?</think>", "", str(content), flags=re.DOTALL).strip()

    # Try the whole reply before unwrapping fences: a value inside the JSON
    # (such as fixed code) may itself contain ``` markers.
    candidates = [text]
    start, end = text.find("{"), text.rfind("}")
    if 0 <= start < end:
        candidates.append(text[start:end + 1])
    candidates.extend(re.findall(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.DOTALL))
    for candidate in candidates:
        try:
            parsed = json.loads(candidate, strict=False)
        except ValueError:
            continue
        if isinstance(parsed, dict):
            return parsed
    return {}
