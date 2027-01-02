"""Idempotent SQL migrations runner.

Tracks applied migrations in a `schema_migrations` table so re-runs are safe.
Applies every `.sql` file under `backend/migrations/` in lexicographic order.

Usage:
    python -m services.migrations_runner
"""
from __future__ import annotations

import hashlib
import logging
import sys
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import text

from platform_db import engine, lock_tables

logger = logging.getLogger("codespectra.migrations")

MIGRATIONS_DIR = Path(__file__).resolve().parent.parent / "migrations"


_BOOTSTRAP_SQL = """
CREATE TABLE IF NOT EXISTS schema_migrations (
    id VARCHAR(255) PRIMARY KEY,
    checksum VARCHAR(64) NOT NULL,
    applied_at TIMESTAMP NOT NULL
);
"""


def _bootstrap(conn) -> None:
    conn.execute(text(_BOOTSTRAP_SQL))
    lock_tables(conn, ["schema_migrations"])


def _already_applied(conn) -> dict[str, str]:
    rows = conn.execute(text("SELECT id, checksum FROM schema_migrations")).all()
    return {row[0]: row[1] for row in rows}


def _sql_statements(sql: str) -> list[str]:
    """Naive statement splitter. Ignores empty/comment-only statements."""
    statements = []
    for raw in sql.split(";"):
        stmt = raw.strip()
        if not stmt or all(line.strip().startswith("--") for line in stmt.splitlines()):
            continue
        statements.append(stmt)
    return statements


def apply_migrations(directory: Path | None = None) -> list[str]:
    directory = directory or MIGRATIONS_DIR
    if engine.dialect.name == "sqlite" and directory.resolve() == MIGRATIONS_DIR.resolve():
        # Checked-in migrations use PostgreSQL UUID/JSONB/TIMESTAMPTZ syntax.
        # SQLite development schemas are created from SQLAlchemy metadata.
        logger.info("Skipping PostgreSQL migrations for SQLite development database")
        return []
    if not directory.exists():
        logger.info("No migrations directory at %s — nothing to do.", directory)
        return []

    applied: list[str] = []
    files = sorted(p for p in directory.glob("*.sql"))
    with engine.begin() as conn:
        _bootstrap(conn)
        seen = _already_applied(conn)
        for file in files:
            migration_id = file.name
            sql = file.read_text(encoding="utf-8")
            checksum = hashlib.sha256(sql.encode("utf-8")).hexdigest()

            if migration_id in seen:
                if seen[migration_id] != checksum:
                    raise RuntimeError(
                        f"Applied migration {migration_id} has changed; create a new migration instead."
                    )
                logger.info("skip  %s (already applied)", migration_id)
                continue

            logger.info("apply %s", migration_id)
            for stmt in _sql_statements(sql):
                conn.execute(text(stmt))
            conn.execute(
                text(
                    "INSERT INTO schema_migrations (id, checksum, applied_at) "
                    "VALUES (:id, :checksum, :applied_at)"
                ),
                {"id": migration_id, "checksum": checksum, "applied_at": datetime.now(timezone.utc)},
            )
            applied.append(migration_id)
    return applied


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    applied = apply_migrations()
    if not applied:
        print("Schema is up to date.")
    else:
        print(f"Applied {len(applied)} migration(s):")
        for m in applied:
            print(f"  • {m}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
