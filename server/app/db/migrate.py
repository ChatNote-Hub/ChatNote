from __future__ import annotations

from importlib import resources

from psycopg import Connection

MIGRATIONS_PACKAGE = "app.db.migrations"
LOCK_KEY = 4242


def _available() -> list[tuple[str, str]]:
    files = resources.files(MIGRATIONS_PACKAGE).iterdir()
    scripts = sorted(f for f in files if f.name.endswith(".sql"))
    return [(script.name.removesuffix(".sql"), script.read_text(encoding="utf-8")) for script in scripts]


def _applied(conn: Connection) -> set[str]:
    conn.execute(
        "CREATE TABLE IF NOT EXISTS schema_migrations ("
        " version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())"
    )
    rows = conn.execute("SELECT version FROM schema_migrations").fetchall()
    applied = {row["version"] for row in rows}
    legacy = conn.execute("SELECT to_regclass('public.users') IS NOT NULL AS present").fetchone()
    if not applied and legacy and legacy["present"]:
        conn.execute("INSERT INTO schema_migrations (version) VALUES ('001_init')")
        applied.add("001_init")
    return applied


def migrate(conn: Connection) -> list[str]:
    conn.execute("SELECT pg_advisory_xact_lock(%s)", (LOCK_KEY,))
    applied = _applied(conn)
    ran = []
    for version, sql in _available():
        if version in applied:
            continue
        conn.execute(sql)
        conn.execute("INSERT INTO schema_migrations (version) VALUES (%s)", (version,))
        ran.append(version)
    return ran
