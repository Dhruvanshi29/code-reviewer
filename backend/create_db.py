import os
from pathlib import Path

import psycopg2


def setup_db() -> None:
    conn_string = os.getenv("DATABASE_URL")
    if not conn_string:
        raise RuntimeError("DATABASE_URL must be set before running database setup.")

    migration_dir = Path(__file__).parent / "migrations"

    with psycopg2.connect(conn_string) as conn:
        conn.autocommit = True
        with conn.cursor() as cur:
            for migration_path in sorted(migration_dir.glob("*.sql")):
                cur.execute(migration_path.read_text(encoding="utf-8"))

    print("Database migrations applied successfully.")


if __name__ == "__main__":
    setup_db()
