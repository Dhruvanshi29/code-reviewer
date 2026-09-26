from __future__ import annotations

import logging
from typing import Any

from fastapi import FastAPI

logger = logging.getLogger("codespectra.observability")


def install_observability(app: FastAPI) -> None:
    """Attach Prometheus instrumentation if the optional dependency is
    available. Non-fatal when the library is missing (e.g. in test envs)."""
    try:
        from prometheus_fastapi_instrumentator import Instrumentator  # type: ignore
    except Exception:
        logger.info("prometheus_fastapi_instrumentator not installed; /metrics disabled.")
        return

    try:
        instrumentator: Any = Instrumentator(
            should_group_status_codes=True,
            should_ignore_untemplated=True,
            excluded_handlers=["/metrics", "/health", "/", "/docs", "/openapi.json"],
        )
        instrumentator.instrument(app).expose(app, endpoint="/metrics", include_in_schema=False)
        logger.info("Prometheus metrics exposed at /metrics")
    except Exception:
        logger.warning("Failed to install Prometheus instrumentation", exc_info=True)
