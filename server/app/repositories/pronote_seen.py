from __future__ import annotations

from psycopg import Connection


def has_baseline(conn: Connection, user_id: str, student_key: str, kind: str) -> bool:
    row = conn.execute(
        "SELECT 1 FROM pronote_seen WHERE user_id = %s AND student_key = %s AND kind = %s LIMIT 1",
        (user_id, student_key, kind),
    ).fetchone()
    return row is not None


def remember(conn: Connection, user_id: str, student_key: str, kind: str, item_ids: list[str]) -> list[str]:
    fresh = []
    for item_id in dict.fromkeys(item_ids):
        inserted = conn.execute(
            "INSERT INTO pronote_seen (user_id, student_key, kind, item_id) VALUES (%s, %s, %s, %s) "
            "ON CONFLICT DO NOTHING",
            (user_id, student_key, kind, item_id),
        ).rowcount
        if inserted:
            fresh.append(item_id)
    return fresh
