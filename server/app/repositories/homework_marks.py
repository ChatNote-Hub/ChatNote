from __future__ import annotations

from psycopg import Connection


def done_ids(conn: Connection, user_id: str, homework_ids: list[str]) -> dict[str, bool]:
    if not homework_ids:
        return {}
    rows = conn.execute(
        "SELECT homework_id, done FROM homework_marks WHERE user_id = %s AND homework_id = ANY(%s)",
        (user_id, homework_ids),
    ).fetchall()
    return {row["homework_id"]: row["done"] for row in rows}


def mark(conn: Connection, user_id: str, homework_id: str, done: bool) -> None:
    conn.execute(
        "INSERT INTO homework_marks (user_id, homework_id, done) VALUES (%s, %s, %s)"
        " ON CONFLICT (user_id, homework_id) DO UPDATE SET done = EXCLUDED.done, updated_at = now()",
        (user_id, homework_id, done),
    )
