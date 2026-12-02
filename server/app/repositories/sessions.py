from __future__ import annotations

from datetime import timedelta
from typing import Any

from psycopg import Connection

from app.core.security import hash_token, new_token

Row = dict[str, Any]


def create(conn: Connection, user_id: str, provider: str, ttl: timedelta) -> tuple[str, str]:
    token = new_token()
    token_hash = hash_token(token)
    conn.execute("DELETE FROM sessions WHERE expires_at < now()")
    conn.execute(
        "INSERT INTO sessions (token_hash, user_id, provider, expires_at) VALUES (%s, %s, %s, now() + %s)",
        (token_hash, user_id, provider, ttl),
    )
    return token, token_hash


def get(conn: Connection, token: str) -> Row | None:
    return conn.execute(
        "SELECT s.token_hash, s.provider, u.* FROM sessions s JOIN users u ON u.id = s.user_id"
        " WHERE s.token_hash = %s AND s.expires_at > now()",
        (hash_token(token),),
    ).fetchone()


def delete(conn: Connection, token_hash: str) -> None:
    conn.execute("DELETE FROM sessions WHERE token_hash = %s", (token_hash,))


def active_hashes(conn: Connection, user_id: str) -> list[str]:
    rows = conn.execute(
        "SELECT token_hash FROM sessions WHERE user_id = %s AND expires_at > now() ORDER BY created_at DESC",
        (user_id,),
    ).fetchall()
    return [row["token_hash"] for row in rows]
