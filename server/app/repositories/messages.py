from __future__ import annotations

from datetime import datetime
from typing import Any

from psycopg import Connection

from app.repositories import conversations

Row = dict[str, Any]

SELECT_SQL = """
SELECT m.*, u.nom AS author_nom, u.role AS author_role, c.kind
FROM messages m
JOIN conversations c ON c.id = m.conversation_id
LEFT JOIN users u ON u.id = m.author_id
"""


def to_view(row: Row, viewer_id: str | None) -> Row:
    mine = viewer_id is not None and row["author_id"] == viewer_id
    show_sender = viewer_id is None or (row["kind"] == "group" and not mine)
    return {
        "id": row["id"],
        "auteurId": row["author_id"],
        "auteur": "moi" if mine else "correspondant",
        "expediteur": (row["author_nom"] or "Utilisateur supprimé") if show_sender else None,
        "auteurRole": row["author_role"],
        "contenu": row["contenu"],
        "horodatage": row["created_at"].isoformat(),
    }


def list_for(conn: Connection, conversation_id: str, viewer_id: str | None, after: int = 0) -> list[Row]:
    rows = conn.execute(
        SELECT_SQL + " WHERE m.conversation_id = %s AND m.id > %s ORDER BY m.id",
        (conversation_id, after),
    ).fetchall()
    return [to_view(row, viewer_id) for row in rows]


def add(
    conn: Connection,
    conversation_id: str,
    author_id: str,
    contenu: str,
    created_at: datetime | None = None,
) -> Row:
    inserted = conn.execute(
        "INSERT INTO messages (conversation_id, author_id, contenu, created_at)"
        " VALUES (%s, %s, %s, COALESCE(%s, now())) RETURNING id",
        (conversation_id, author_id, contenu, created_at),
    ).fetchone()
    assert inserted is not None
    conversations.mark_read(conn, conversation_id, author_id, inserted["id"])
    row = conn.execute(SELECT_SQL + " WHERE m.id = %s", (inserted["id"],)).fetchone()
    assert row is not None
    return to_view(row, author_id)


def get(conn: Connection, message_id: int) -> Row | None:
    return conn.execute("SELECT * FROM messages WHERE id = %s", (message_id,)).fetchone()


def delete(conn: Connection, message_id: int) -> bool:
    return conn.execute("DELETE FROM messages WHERE id = %s", (message_id,)).rowcount > 0
