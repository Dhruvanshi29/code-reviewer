"""Content-addressed cache for deterministic LLM calls.

Keyed on SHA-256 of the request payload so identical `/review` requests skip
the LLM entirely. Uses an in-process bounded LRU by default; can be swapped for
Redis by monkeypatching the module-level `_backend` reference.
"""
from __future__ import annotations

import hashlib
import json
import logging
import os
import time
from collections import OrderedDict
from threading import RLock
from typing import Any, Optional

from services.prometheus_metrics import record_cache_hit, record_cache_miss

logger = logging.getLogger("codespectra.cache")


CACHE_TTL_SECONDS = int(os.getenv("LLM_CACHE_TTL_SECONDS", str(60 * 60 * 24 * 7)))  # 7d
CACHE_MAX_ENTRIES = int(os.getenv("LLM_CACHE_MAX_ENTRIES", "1024"))
CACHE_ENABLED = os.getenv("LLM_CACHE_ENABLED", "true").lower() in ("1", "true", "yes")


class _LRU:
    def __init__(self, max_entries: int) -> None:
        self._max = max_entries
        self._store: OrderedDict[str, tuple[float, Any]] = OrderedDict()
        self._lock = RLock()

    def get(self, key: str) -> Optional[Any]:
        with self._lock:
            item = self._store.get(key)
            if item is None:
                return None
            expires_at, value = item
            if expires_at < time.time():
                self._store.pop(key, None)
                return None
            self._store.move_to_end(key)
            return value

    def set(self, key: str, value: Any, ttl: int) -> None:
        with self._lock:
            self._store[key] = (time.time() + ttl, value)
            self._store.move_to_end(key)
            while len(self._store) > self._max:
                self._store.popitem(last=False)

    def clear(self) -> None:
        with self._lock:
            self._store.clear()

    def size(self) -> int:
        with self._lock:
            return len(self._store)


_backend = _LRU(CACHE_MAX_ENTRIES)
_hits = 0
_misses = 0


def cache_key(*parts: Any) -> str:
    payload = json.dumps(parts, sort_keys=True, default=str, ensure_ascii=False)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def get(key: str) -> Optional[Any]:
    global _hits, _misses
    if not CACHE_ENABLED:
        return None
    value = _backend.get(key)
    if value is None:
        _misses += 1
        record_cache_miss()
        return None
    _hits += 1
    record_cache_hit()
    return value


def put(key: str, value: Any, ttl: int = CACHE_TTL_SECONDS) -> None:
    if not CACHE_ENABLED:
        return
    try:
        _backend.set(key, value, ttl)
    except Exception:
        logger.exception("cache put failed")


def stats() -> dict[str, Any]:
    total = _hits + _misses
    return {
        "enabled": CACHE_ENABLED,
        "size": _backend.size(),
        "max_entries": CACHE_MAX_ENTRIES,
        "ttl_seconds": CACHE_TTL_SECONDS,
        "hits": _hits,
        "misses": _misses,
        "hit_ratio": round(_hits / total, 4) if total else 0.0,
    }


def clear() -> None:
    _backend.clear()
