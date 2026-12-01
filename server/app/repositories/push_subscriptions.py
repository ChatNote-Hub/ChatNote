from __future__ import annotations

from typing import Any

from psycopg import Connection

Row = dict[str, Any]


def save(conn: Connection, user_id: str, endpoint: str, p256dh: str, auth: str) -> None:
    conn.execute(
        "INSERT INTO push_subscriptions (endpoint, user_id, p256dh, auth) VALUES (%s, %s, %s, %s)"
        " ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh,"
        " auth = EXCLUDED.auth",
        (endpoint, user_id, p256dh, auth),
    )


def delete(conn: Connection, endpoint: str, user_id: str | None = None) -> None:
    if user_id is None:
        conn.execute("DELETE FROM push_subscriptions WHERE endpoint = %s", (endpoint,))
    else:
        conn.execute("DELETE FROM push_subscriptions WHERE endpoint = %s AND user_id = %s", (endpoint, user_id))


def for_users(conn: Connection, user_ids: list[str]) -> list[Row]:
    if not user_ids:
        return []
    return conn.execute("SELECT * FROM push_subscriptions WHERE user_id = ANY(%s)", (user_ids,)).fetchall()


def count_for(conn: Connection, user_id: str) -> int:
    row = conn.execute("SELECT COUNT(*) AS n FROM push_subscriptions WHERE user_id = %s", (user_id,)).fetchone()
    return row["n"] if row else 0


def touch(conn: Connection, endpoint: str) -> None:
    conn.execute("UPDATE push_subscriptions SET last_used = now() WHERE endpoint = %s", (endpoint,))
