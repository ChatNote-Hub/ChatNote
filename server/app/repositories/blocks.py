from __future__ import annotations

from typing import Any

from psycopg import Connection

Row = dict[str, Any]


def block(conn: Connection, blocker_id: str, blocked_id: str) -> None:
    conn.execute(
        "INSERT INTO blocks (blocker_id, blocked_id) VALUES (%s, %s) ON CONFLICT DO NOTHING", (blocker_id, blocked_id)
    )


def unblock(conn: Connection, blocker_id: str, blocked_id: str) -> None:
    conn.execute("DELETE FROM blocks WHERE blocker_id = %s AND blocked_id = %s", (blocker_id, blocked_id))


def blocked_by(conn: Connection, blocker_id: str) -> set[str]:
    rows = conn.execute("SELECT blocked_id FROM blocks WHERE blocker_id = %s", (blocker_id,)).fetchall()
    return {row["blocked_id"] for row in rows}


def between(conn: Connection, first: str, second: str) -> bool:
    row = conn.execute(
        "SELECT 1 FROM blocks WHERE (blocker_id = %s AND blocked_id = %s) OR (blocker_id = %s AND blocked_id = %s)",
        (first, second, second, first),
    ).fetchone()
    return row is not None


def blockers_of(conn: Connection, user_id: str, among: list[str]) -> set[str]:
    rows = conn.execute(
        "SELECT blocker_id FROM blocks WHERE blocked_id = %s AND blocker_id = ANY(%s)", (user_id, among)
    ).fetchall()
    return {row["blocker_id"] for row in rows}


def list_for(conn: Connection, blocker_id: str) -> list[Row]:
    rows = conn.execute(
        "SELECT u.id, u.nom, b.created_at FROM blocks b JOIN users u ON u.id = b.blocked_id"
        " WHERE b.blocker_id = %s ORDER BY u.nom",
        (blocker_id,),
    ).fetchall()
    return [{"id": row["id"], "nom": row["nom"], "depuis": row["created_at"].isoformat()} for row in rows]
