"""Custom Prometheus metrics for LLM cache, circuit breaker and cost.

Falls back to a no-op implementation if `prometheus_client` is not installed so
tests and lightweight dev environments continue to work without observability
dependencies.
"""
from __future__ import annotations

import logging
from typing import Any

logger = logging.getLogger("codespectra.metrics")


class _NoopMetric:
    def labels(self, *_a: Any, **_kw: Any) -> "_NoopMetric":
        return self

    def inc(self, *_a: Any, **_kw: Any) -> None:
        return None

    def set(self, *_a: Any, **_kw: Any) -> None:
        return None


try:
    from prometheus_client import Counter, Gauge  # type: ignore

    def _counter(name: str, doc: str) -> Any:
        try:
            return Counter(name, doc)
        except ValueError:
            # Already registered (module re-imported in tests).
            from prometheus_client import REGISTRY  # type: ignore
            return REGISTRY._names_to_collectors[name]  # type: ignore[attr-defined]

    def _gauge(name: str, doc: str) -> Any:
        try:
            return Gauge(name, doc)
        except ValueError:
            from prometheus_client import REGISTRY  # type: ignore
            return REGISTRY._names_to_collectors[name]  # type: ignore[attr-defined]

    LLM_CACHE_HITS = _counter("llm_cache_hits_total", "LLM response cache hits.")
    LLM_CACHE_MISSES = _counter("llm_cache_misses_total", "LLM response cache misses.")
    LLM_COST_USD = _counter("llm_cost_usd_total", "Cumulative LLM spend in USD.")
    LLM_CIRCUIT_STATE = _gauge(
        "llm_circuit_state",
        "LLM circuit breaker state (0=CLOSED, 1=HALF_OPEN, 2=OPEN).",
    )
    ENABLED = True
except Exception:
    logger.info("prometheus_client not installed; custom LLM metrics disabled.")
    LLM_CACHE_HITS = _NoopMetric()
    LLM_CACHE_MISSES = _NoopMetric()
    LLM_COST_USD = _NoopMetric()
    LLM_CIRCUIT_STATE = _NoopMetric()
    ENABLED = False


_CIRCUIT_STATE_VALUES = {"closed": 0, "half_open": 1, "open": 2}


def set_circuit_state(state: str) -> None:
    LLM_CIRCUIT_STATE.set(_CIRCUIT_STATE_VALUES.get(state, 0))


def record_cache_hit() -> None:
    LLM_CACHE_HITS.inc()


def record_cache_miss() -> None:
    LLM_CACHE_MISSES.inc()


def record_cost(usd: float) -> None:
    if usd and usd > 0:
        LLM_COST_USD.inc(usd)
