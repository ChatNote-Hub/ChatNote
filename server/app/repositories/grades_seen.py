from __future__ import annotations

from psycopg import Connection


def known(conn: Connection, user_id: str, student_key: str) -> set[str]:
    rows = conn.execute(
        "SELECT grade_id FROM grades_seen WHERE user_id = %s AND student_key = %s", (user_id, student_key)
    ).fetchall()
    return {row["grade_id"] for row in rows}


def has_baseline(conn: Connection, user_id: str, student_key: str) -> bool:
    row = conn.execute(
        "SELECT 1 FROM grades_seen WHERE user_id = %s AND student_key = %s LIMIT 1", (user_id, student_key)
    ).fetchone()
    return row is not None


def remember(conn: Connection, user_id: str, student_key: str, grade_ids: list[str]) -> list[str]:
    fresh = []
    for grade_id in dict.fromkeys(grade_ids):
        inserted = conn.execute(
            "INSERT INTO grades_seen (user_id, student_key, grade_id) VALUES (%s, %s, %s) ON CONFLICT DO NOTHING",
            (user_id, student_key, grade_id),
        ).rowcount
        if inserted:
            fresh.append(grade_id)
    return fresh
