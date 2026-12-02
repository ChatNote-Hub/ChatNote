from __future__ import annotations

from datetime import datetime
from typing import Any

from psycopg import Connection
from psycopg.types.json import Jsonb

from app.core.previews import message_preview
from app.repositories import blocks, conversations, mentions, polls, reactions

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
        "modifie": row["edited_at"] is not None,
        "reponseAId": row["reply_to_id"],
    }


def _reply_views(conn: Connection, reply_ids: list[int]) -> dict[int, Row]:
    if not reply_ids:
        return {}
    rows = conn.execute(SELECT_SQL + " WHERE m.id = ANY(%s)", (reply_ids,)).fetchall()
    return {
        row["id"]: {
            "id": row["id"],
            "auteurId": row["author_id"],
            "expediteur": row["author_nom"] or "Utilisateur supprimé",
            "apercu": message_preview(row["type"], row["contenu"], row["payload"])[:160],
        }
        for row in rows
    }


def _with_polls(conn: Connection, rows: list[Row], viewer_id: str | None) -> list[Row]:
    views = [to_view(row, viewer_id) for row in rows]
    poll_ids = [view["id"] for view in views if view["type"] == "sondage"]
    poll_views = polls.views(conn, poll_ids, viewer_id)
    mentioned = mentions.for_messages(conn, [view["id"] for view in views if view["type"] == "texte"])
    replies = _reply_views(conn, [view["reponseAId"] for view in views if view["reponseAId"]])
    reacted = reactions.for_messages(conn, [view["id"] for view in views], viewer_id)
    blocked = blocks.blocked_by(conn, viewer_id) if viewer_id else set()
    for view in views:
        view["auteurBloque"] = view["auteurId"] in blocked
        reply_id = view.pop("reponseAId")
        view["reponseA"] = replies.get(reply_id) if reply_id else None
        view["reactions"] = reacted.get(view["id"], [])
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
    reply_to: int | None = None,
) -> Row:
    inserted = conn.execute(
        "INSERT INTO messages (conversation_id, author_id, contenu, type, payload, created_at, reply_to_id)"
        " VALUES (%s, %s, %s, %s, %s, COALESCE(%s, now()), %s) RETURNING id",
        (
            conversation_id,
            author_id,
            contenu,
            kind,
            Jsonb(payload) if payload is not None else None,
            created_at,
            reply_to,
        ),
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


def edit(conn: Connection, message_id: int, contenu: str) -> None:
    conn.execute("UPDATE messages SET contenu = %s, edited_at = now() WHERE id = %s", (contenu, message_id))


SEARCH_SQL = """
SELECT m.id, m.conversation_id, m.type, m.contenu, m.payload, m.created_at, m.author_id, u.nom AS author_nom
FROM messages m
JOIN conversation_members cm ON cm.conversation_id = m.conversation_id AND cm.user_id = %(viewer)s
LEFT JOIN users u ON u.id = m.author_id
WHERE m.contenu ILIKE %(pattern)s
   OR m.payload->>'nom' ILIKE %(pattern)s
   OR m.payload->>'titre' ILIKE %(pattern)s
   OR m.payload->>'matiere' ILIKE %(pattern)s
   OR m.payload->>'question' ILIKE %(pattern)s
ORDER BY m.id DESC
LIMIT %(limit)s
"""


def _escape_like(text: str) -> str:
    return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def search(conn: Connection, viewer_id: str, query: str, limit: int = 40) -> list[Row]:
    rows = conn.execute(
        SEARCH_SQL, {"viewer": viewer_id, "pattern": f"%{_escape_like(query)}%", "limit": limit}
    ).fetchall()
    return [
        {
            "id": row["id"],
            "conversationId": row["conversation_id"],
            "type": row["type"],
            "apercu": message_preview(row["type"], row["contenu"], row["payload"])[:200],
            "fichier": (row["payload"] or {}).get("nom") if row["type"] in MEDIA_TYPES else None,
            "expediteur": "Vous" if row["author_id"] == viewer_id else row["author_nom"] or "Utilisateur supprimé",
            "horodatage": row["created_at"].isoformat(),
        }
        for row in rows
    ]


def delete(conn: Connection, message_id: int) -> bool:
    return conn.execute("DELETE FROM messages WHERE id = %s", (message_id,)).rowcount > 0
