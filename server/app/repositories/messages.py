from __future__ import annotations

from datetime import datetime
from typing import Any

from psycopg import Connection

from app.core.e2ee import ENCRYPTED
from app.core.previews import message_preview
from app.core.text import normalize
from app.repositories import blocks, conversations, mentions, polls, reactions, vault

Row = dict[str, Any]

SELECT_SQL = """
SELECT m.*, u.nom AS author_nom, u.role AS author_role, c.kind
FROM messages m
JOIN conversations c ON c.id = m.conversation_id
LEFT JOIN users u ON u.id = m.author_id
"""


MEDIA_TYPES = {"image", "fichier", "vocal"}
SEARCH_WINDOW = 5000
SEARCH_FIELDS = ("nom", "titre", "matiere", "question")


def _data(row: Row) -> dict[str, Any] | None:
    payload = row["payload"]
    if row["type"] == "sondage":
        return None
    if row["type"] == ENCRYPTED and payload and payload.get("pieceJointe"):
        return {**payload, "url": f"/api/medias/{payload['pieceJointe']}"}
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
    rows = vault.reveal(conn, conn.execute(SELECT_SQL + " WHERE m.id = ANY(%s)", (reply_ids,)).fetchall())
    return {
        row["id"]: {
            "id": row["id"],
            "auteurId": row["author_id"],
            "expediteur": row["author_nom"] or "Utilisateur supprimé",
            "apercu": message_preview(row["type"], row["contenu"], row["payload"])[:160],
            "chiffre": row["payload"] if row["type"] == ENCRYPTED else None,
        }
        for row in rows
    }


def _with_polls(conn: Connection, rows: list[Row], viewer_id: str | None) -> list[Row]:
    rows = vault.reveal(conn, rows)
    views = [to_view(row, viewer_id) for row in rows]
    poll_ids = [view["id"] for view in views if view["type"] == "sondage"]
    poll_views = polls.views(conn, poll_ids, viewer_id, {row["id"]: row["payload"] for row in rows})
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
    rows = vault.reveal(
        conn,
        conn.execute(
            "SELECT * FROM messages WHERE conversation_id = %s AND type = 'sondage'", (conversation_id,)
        ).fetchall(),
    )
    found = polls.views(conn, [row["id"] for row in rows], viewer_id, {row["id"]: row["payload"] for row in rows})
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
        "INSERT INTO messages (conversation_id, author_id, contenu, type, created_at, reply_to_id)"
        " VALUES (%s, %s, '', %s, COALESCE(%s, now()), %s) RETURNING id",
        (conversation_id, author_id, kind, created_at, reply_to),
    ).fetchone()
    assert inserted is not None
    if poll is not None:
        payload = {**(payload or {}), "question": poll["question"], "options": poll["options"]}
    sealed = vault.seal_message(conn, conversation_id, inserted["id"], contenu, payload)
    conn.execute("UPDATE messages SET sealed = %s WHERE id = %s", (sealed, inserted["id"]))
    if poll is not None:
        polls.create(conn, inserted["id"], **poll)
    if mentioned:
        mentions.save(conn, inserted["id"], mentioned)
    conversations.mark_read(conn, conversation_id, author_id, inserted["id"])
    view = view_one(conn, inserted["id"], author_id)
    assert view is not None
    return view


def get(conn: Connection, message_id: int) -> Row | None:
    row = conn.execute("SELECT * FROM messages WHERE id = %s", (message_id,)).fetchone()
    return vault.reveal(conn, [row])[0] if row else None


def edit(conn: Connection, message_id: int, contenu: str) -> None:
    message = get(conn, message_id)
    if message is None:
        return
    sealed = vault.seal_message(conn, message["conversation_id"], message_id, contenu, message["payload"])
    conn.execute(
        "UPDATE messages SET sealed = %s, contenu = '', payload = NULL, edited_at = now() WHERE id = %s",
        (sealed, message_id),
    )


SEARCH_SQL = """
SELECT m.id, m.conversation_id, m.type, m.sealed, m.contenu, m.payload, m.created_at, m.author_id,
    u.nom AS author_nom
FROM messages m
JOIN conversation_members cm ON cm.conversation_id = m.conversation_id AND cm.user_id = %(viewer)s
LEFT JOIN users u ON u.id = m.author_id
ORDER BY m.id DESC
LIMIT %(window)s
"""


def _matches(row: Row, needle: str) -> bool:
    payload = row["payload"] or {}
    texts = [row["contenu"], *(str(payload.get(field) or "") for field in SEARCH_FIELDS)]
    return any(needle in normalize(text) for text in texts if text)


def search(conn: Connection, viewer_id: str, query: str, limit: int = 40) -> list[Row]:
    needle = normalize(query)
    candidates = vault.reveal(conn, conn.execute(SEARCH_SQL, {"viewer": viewer_id, "window": SEARCH_WINDOW}).fetchall())
    rows = [row for row in candidates if _matches(row, needle)][:limit]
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


def replace_payload(conn: Connection, message_id: int, payload: dict[str, Any]) -> None:
    message = get(conn, message_id)
    if message is None:
        return
    sealed = vault.seal_message(conn, message["conversation_id"], message_id, "", payload)
    conn.execute("UPDATE messages SET sealed = %s, edited_at = now() WHERE id = %s", (sealed, message_id))


def window(conn: Connection, conversation_id: str, message_id: int, around: int) -> list[Row]:
    rows = conn.execute(
        "(" + SELECT_SQL + " WHERE m.conversation_id = %(c)s AND m.id <= %(m)s ORDER BY m.id DESC LIMIT %(n)s)"
        " UNION ALL (" + SELECT_SQL + " WHERE m.conversation_id = %(c)s AND m.id > %(m)s ORDER BY m.id LIMIT %(k)s)",
        {"c": conversation_id, "m": message_id, "n": around + 1, "k": around},
    ).fetchall()
    return sorted(vault.reveal(conn, rows), key=lambda row: row["id"])


def delete_by_author(conn: Connection, author_id: str) -> list[int]:
    rows = conn.execute("DELETE FROM messages WHERE author_id = %s RETURNING id", (author_id,)).fetchall()
    return [row["id"] for row in rows]
