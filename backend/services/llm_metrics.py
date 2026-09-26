"""Per-request LLM cost accounting.

Stores approximate token and USD cost estimates alongside each audit entry.
Prices come from environment variables so pricing changes don't need code
changes.
"""
from __future__ import annotations

import logging
import os
from dataclasses import dataclass
from typing import Any

logger = logging.getLogger("codespectra.llm_metrics")


def _rate(env: str, default: float) -> float:
    try:
        return float(os.getenv(env, str(default)))
    except (ValueError, TypeError):
        return default


PROMPT_USD_PER_1K = _rate("LLM_PROMPT_USD_PER_1K", 0.0006)
COMPLETION_USD_PER_1K = _rate("LLM_COMPLETION_USD_PER_1K", 0.0012)


@dataclass(frozen=True)
class LLMUsage:
    prompt_tokens: int = 0
    completion_tokens: int = 0
    cost_usd: float = 0.0

    def to_dict(self) -> dict[str, Any]:
        return {
            "prompt_tokens": self.prompt_tokens,
            "completion_tokens": self.completion_tokens,
            "cost_usd": round(self.cost_usd, 6),
        }


def compute_cost(prompt_tokens: int, completion_tokens: int) -> float:
    return (
        (prompt_tokens or 0) / 1000.0 * PROMPT_USD_PER_1K
        + (completion_tokens or 0) / 1000.0 * COMPLETION_USD_PER_1K
    )


def usage_from_openai_response(response: Any) -> LLMUsage:
    """Extract usage from an OpenAI-compatible response (works for NVIDIA
    NIM + Groq). Returns zero-usage when unavailable."""
    try:
        usage = getattr(response, "usage", None)
        if usage is None and isinstance(response, dict):
            usage = response.get("usage")
        if usage is None:
            return LLMUsage()
        prompt = int(getattr(usage, "prompt_tokens", None) or (usage.get("prompt_tokens") if isinstance(usage, dict) else 0) or 0)
        completion = int(getattr(usage, "completion_tokens", None) or (usage.get("completion_tokens") if isinstance(usage, dict) else 0) or 0)
        return LLMUsage(prompt, completion, compute_cost(prompt, completion))
    except Exception:  # pragma: no cover - best-effort
        logger.debug("could not parse LLM usage", exc_info=True)
        return LLMUsage()


def estimate_from_text(prompt: str, completion: str) -> LLMUsage:
    """Rough approximation when the provider does not return token counts."""
    # ~4 chars per token is a widely-used heuristic.
    prompt_tokens = max(1, len(prompt) // 4)
    completion_tokens = max(1, len(completion) // 4)
    return LLMUsage(prompt_tokens, completion_tokens, compute_cost(prompt_tokens, completion_tokens))
