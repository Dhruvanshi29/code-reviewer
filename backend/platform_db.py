import logging
import os
import time
from contextlib import contextmanager
from typing import Generator, Iterable

from sqlalchemy import Connection, Engine, bindparam, create_engine, text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session, declarative_base, sessionmaker


logger = logging.getLogger("codespectra.db")

LOCAL_DATABASE_URL = "sqlite:///./codespectra_platform.db"


def _connect(url: str) -> Engine:
    return create_engine(
        url,
        future=True,
        pool_pre_ping=True,
        pool_recycle=1800,
        connect_args={"check_same_thread": False} if url.startswith("sqlite") else {"connect_timeout": 10},
    )


def open_database(url: str) -> tuple[Engine, bool]:
    """Return an engine, and whether it is the temporary local fallback.

    When the configured server cannot be reached at startup, the app keeps
    working on a local file. Data written there is lost on the next restart.
    """
    # Supabase / Render provide postgres:// but SQLAlchemy requires postgresql://
    url = url.replace("postgres://", "postgresql://", 1)
    configured = _connect(url)
    if url.startswith("sqlite"):
        return configured, False
    for attempt in range(3):
        try:
            with configured.connect():
                return configured, False
        except OperationalError as exc:
            logger.warning("database connection attempt %s failed: %s", attempt + 1, exc.orig)
            time.sleep(attempt)
    logger.error("DATABASE_URL is unreachable; using temporary local storage until the next restart")
    configured.dispose()
    return _connect(LOCAL_DATABASE_URL), True


engine, USING_FALLBACK = open_database(os.getenv("DATABASE_URL") or LOCAL_DATABASE_URL)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)
Base = declarative_base()


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@contextmanager
def session_scope() -> Generator[Session, None, None]:
    session = SessionLocal()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def lock_tables(conn: Connection, names: Iterable[str]) -> None:
    """Turn on row-level security, with no policies, so only the owner gets in.

    Supabase serves every table in `public` to anyone with the project's public
    key unless this is on. This server connects as the owner and is unaffected.
    """
    if conn.dialect.name != "postgresql":
        return
    unlocked = conn.execute(
        text(
            "SELECT c.oid::regclass::text FROM pg_class c "
            "WHERE c.relnamespace = current_schema()::regnamespace AND c.relkind = 'r' "
            "AND NOT c.relrowsecurity AND c.relname IN :names"
        ).bindparams(bindparam("names", expanding=True)),
        {"names": list(names)},
    ).scalars().all()
    for table in unlocked:
        conn.execute(text(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY"))


def init_platform_db() -> None:
    from platform_entities import Base as PlatformBase

    # One transaction, so a table is never there unlocked.
    with engine.begin() as conn:
        PlatformBase.metadata.create_all(bind=conn)
        lock_tables(conn, PlatformBase.metadata.tables)
