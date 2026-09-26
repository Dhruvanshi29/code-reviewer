"""Optional Sentry integration. No-op when SENTRY_DSN is unset or SDK missing.
Kept isolated so the SDK never appears in the critical path."""
from __future__ import annotations

import logging
import os

logger = logging.getLogger("codespectra.sentry")

SENTRY_DSN = os.getenv("SENTRY_DSN", "")
SENTRY_ENV = os.getenv("SENTRY_ENVIRONMENT", os.getenv("APP_ENV", "development"))
SENTRY_TRACES_RATE = float(os.getenv("SENTRY_TRACES_SAMPLE_RATE", "0.0"))


def init_sentry() -> bool:
    if not SENTRY_DSN:
        return False
    try:
        import sentry_sdk  # type: ignore
        from sentry_sdk.integrations.fastapi import FastApiIntegration  # type: ignore
        from sentry_sdk.integrations.sqlalchemy import SqlalchemyIntegration  # type: ignore

        sentry_sdk.init(
            dsn=SENTRY_DSN,
            environment=SENTRY_ENV,
            traces_sample_rate=SENTRY_TRACES_RATE,
            integrations=[FastApiIntegration(), SqlalchemyIntegration()],
            send_default_pii=False,
        )
        logger.info("Sentry initialized (env=%s)", SENTRY_ENV)
        return True
    except Exception:
        logger.info("Sentry SDK not available — skipping")
        return False
