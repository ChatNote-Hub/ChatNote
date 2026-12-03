from __future__ import annotations

from typing import Any

from psycopg import Connection
from psycopg.types.json import Jsonb

Row = dict[str, Any]


def current(conn: Connection, user_id: str) -> Row | None:
    return conn.execute(
        "SELECT * FROM user_keys WHERE user_id = %s ORDER BY version DESC LIMIT 1", (user_id,)
    ).fetchone()


def get(conn: Connection, user_id: str, version: int) -> Row | None:
    return conn.execute("SELECT * FROM user_keys WHERE user_id = %s AND version = %s", (user_id, version)).fetchone()


def add(conn: Connection, user_id: str, public_key: str, backup: dict) -> int:
    row = conn.execute(
        "INSERT INTO user_keys (user_id, version, public_key, backup)"
        " SELECT %s, COALESCE(MAX(version), 0) + 1, %s, %s FROM user_keys WHERE user_id = %s RETURNING version",
        (user_id, public_key, Jsonb(backup), user_id),
    ).fetchone()
    assert row is not None
    return row["version"]


def update_backup(conn: Connection, user_id: str, version: int, backup: dict) -> bool:
    return (
        conn.execute(
            "UPDATE user_keys SET backup = %s WHERE user_id = %s AND version = %s", (Jsonb(backup), user_id, version)
        ).rowcount
        > 0
    )


def current_versions(conn: Connection, user_ids: list[str]) -> dict[str, int]:
    rows = conn.execute(
        "SELECT user_id, MAX(version) AS version FROM user_keys WHERE user_id = ANY(%s) GROUP BY user_id",
        (user_ids,),
    ).fetchall()
    return {row["user_id"]: row["version"] for row in rows}
