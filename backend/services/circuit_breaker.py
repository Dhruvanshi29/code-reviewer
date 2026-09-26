"""Lightweight circuit breaker for external LLM calls.

Opens the circuit after `failure_threshold` consecutive failures, refuses calls
during `reset_timeout` seconds, then allows a single half-open trial. Used to
degrade gracefully to the mock reviewer during upstream outages.
"""
from __future__ import annotations

import logging
import os
import threading
import time
from enum import Enum
from typing import Callable, Optional, TypeVar

from services.prometheus_metrics import set_circuit_state

logger = logging.getLogger("codespectra.circuit")

T = TypeVar("T")


class _State(str, Enum):
    CLOSED = "closed"
    OPEN = "open"
    HALF_OPEN = "half_open"


class CircuitBreaker:
    def __init__(
        self,
        name: str,
        failure_threshold: int = 5,
        reset_timeout: float = 30.0,
    ) -> None:
        self.name = name
        self.failure_threshold = max(1, failure_threshold)
        self.reset_timeout = max(1.0, reset_timeout)
        self._state: _State = _State.CLOSED
        self._failures = 0
        self._opened_at = 0.0
        self._lock = threading.RLock()

    @property
    def state(self) -> str:
        return self._state.value

    def _transition(self, new: _State) -> None:
        if self._state != new:
            logger.info("circuit '%s' %s -> %s", self.name, self._state.value, new.value)
        self._state = new
        set_circuit_state(new.value)

    def _allow(self) -> bool:
        with self._lock:
            if self._state is _State.CLOSED:
                return True
            if self._state is _State.OPEN:
                if time.time() - self._opened_at >= self.reset_timeout:
                    self._transition(_State.HALF_OPEN)
                    return True
                return False
            # HALF_OPEN: single trial call
            return True

    def _on_success(self) -> None:
        with self._lock:
            self._failures = 0
            self._transition(_State.CLOSED)

    def _on_failure(self) -> None:
        with self._lock:
            self._failures += 1
            if self._failures >= self.failure_threshold:
                self._opened_at = time.time()
                self._transition(_State.OPEN)

    def call(self, func: Callable[[], T], fallback: Optional[Callable[[], T]] = None) -> T:
        if not self._allow():
            logger.warning("circuit '%s' OPEN — invoking fallback", self.name)
            if fallback is None:
                raise CircuitOpenError(f"Circuit '{self.name}' is open.")
            return fallback()
        try:
            result = func()
        except Exception:
            self._on_failure()
            if fallback is not None and self._state is _State.OPEN:
                logger.warning("circuit '%s' just opened — invoking fallback", self.name)
                return fallback()
            raise
        else:
            self._on_success()
            return result


class CircuitOpenError(RuntimeError):
    pass


# Shared LLM breaker instance.
LLM_BREAKER = CircuitBreaker(
    name="llm",
    failure_threshold=int(os.getenv("LLM_CIRCUIT_THRESHOLD", "5")),
    reset_timeout=float(os.getenv("LLM_CIRCUIT_RESET_SECONDS", "30")),
)

# Seed initial gauge value.
set_circuit_state(LLM_BREAKER.state)
