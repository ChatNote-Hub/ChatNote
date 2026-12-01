from __future__ import annotations

from datetime import datetime
from typing import Any

from psycopg import Connection
from psycopg.types.json import Jsonb

from app.repositories import conversations, mentions, polls

Row = dict[str, Any]

SELECT_SQL = """
SELECT m.*, u.nom AS author_nom, u.role AS author_role, c.kind
FROM messages m
JOIN conversations c ON c.id = m.conversation_id
LEFT JOIN users u ON u.id = m.author_id
"""


MEDIA_TYPES = {"image", "fichier", "vocal"}


def _data(row: Row) -> dict[str, Any] | None:
    payload = row["payload"]
    if row["type"] == "sondage":
        return None
    if row["type"] in MEDIA_TYPES and payload:
        attachment = payload["pieceJointe"]
        links = {"url": f"/api/medias/{attachment}"}
        if row["type"] == "image":
            links["miniature"] = f"/api/medias/{attachment}?variante=miniature"
        return {**payload, **links}
    return payload


def to_view(row: Row, viewer_id: str | None) -> Row:
    mine = viewer_id is not None and row["author_id"] == viewer_id
    show_sender = viewer_id is None or (row["kind"] == "group" and not mine)
    return {
        "id": row["id"],
        "type": row["type"],
        "auteurId": row["author_id"],
        "auteur": "moi" if mine else "correspondant",
        "expediteur": (row["author_nom"] or "Utilisateur supprimé") if show_sender else None,
        "auteurRole": row["author_role"],
        "contenu": row["contenu"],
        "donnees": _data(row),
        "horodatage": row["created_at"].isoformat(),
    }


def _with_polls(conn: Connection, rows: list[Row], viewer_id: str | None) -> list[Row]:
    views = [to_view(row, viewer_id) for row in rows]
    poll_ids = [view["id"] for view in views if view["type"] == "sondage"]
    poll_views = polls.views(conn, poll_ids, viewer_id)
    mentioned = mentions.for_messages(conn, [view["id"] for view in views if view["type"] == "texte"])
    for view in views:
        if view["type"] == "sondage":
            view["sondage"] = poll_views.get(view["id"])
        view["mentions"] = mentioned.get(view["id"], [])
        view["mentionneMoi"] = viewer_id is not None and any(m["id"] == viewer_id for m in view["mentions"])
    return views


def list_for(conn: Connection, conversation_id: str, viewer_id: str | None, after: int = 0) -> list[Row]:
    rows = conn.execute(
        SELECT_SQL + " WHERE m.conversation_id = %s AND m.id > %s ORDER BY m.id",
        (conversation_id, after),
    ).fetchall()
    return _with_polls(conn, rows, viewer_id)


def view_one(conn: Connection, message_id: int, viewer_id: str | None) -> Row | None:
    row = conn.execute(SELECT_SQL + " WHERE m.id = %s", (message_id,)).fetchone()
    return _with_polls(conn, [row], viewer_id)[0] if row else None


def poll_views(conn: Connection, conversation_id: str, viewer_id: str) -> dict[str, Row]:
    rows = conn.execute(
        "SELECT id FROM messages WHERE conversation_id = %s AND type = 'sondage'", (conversation_id,)
    ).fetchall()
    found = polls.views(conn, [row["id"] for row in rows], viewer_id)
    return {str(message_id): view for message_id, view in found.items()}


def add(
    conn: Connection,
    conversation_id: str,
    author_id: str,
    contenu: str,
    *,
    kind: str = "texte",
    payload: dict[str, Any] | None = None,
    poll: dict[str, Any] | None = None,
    mentioned: list[str] | None = None,
    created_at: datetime | None = None,
) -> Row:
    inserted = conn.execute(
        "INSERT INTO messages (conversation_id, author_id, contenu, type, payload, created_at)"
        " VALUES (%s, %s, %s, %s, %s, COALESCE(%s, now())) RETURNING id",
        (conversation_id, author_id, contenu, kind, Jsonb(payload) if payload is not None else None, created_at),
    ).fetchone()
    assert inserted is not None
    if poll is not None:
        polls.create(conn, inserted["id"], **poll)
    if mentioned:
        mentions.save(conn, inserted["id"], mentioned)
    conversations.mark_read(conn, conversation_id, author_id, inserted["id"])
    view = view_one(conn, inserted["id"], author_id)
    assert view is not None
    return view


def get(conn: Connection, message_id: int) -> Row | None:
    return conn.execute("SELECT * FROM messages WHERE id = %s", (message_id,)).fetchone()


def delete(conn: Connection, message_id: int) -> bool:
    return conn.execute("DELETE FROM messages WHERE id = %s", (message_id,)).rowcount > 0
