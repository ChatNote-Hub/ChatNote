from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from psycopg import Connection

from app.core.previews import message_preview
from app.core.text import initials, new_id

Row = dict[str, Any]

FOREVER_YEAR = 9000
FOREVER = datetime(9999, 12, 31, tzinfo=timezone.utc)

USER_VIEW_SQL = """
SELECT
    c.id, c.kind, c.nom, c.class_name, c.created_at, cm.muted_until,
    other.nom AS other_nom,
    CASE WHEN other.role = 'eleve' THEN other.classe ELSE other.fonction END AS other_detail,
    lm.contenu AS last_contenu,
    lm.type AS last_type,
    lm.payload AS last_payload,
    lm.created_at AS last_at,
    lm.author_id AS last_author_id,
    la.nom AS last_author_nom,
    (SELECT COUNT(*) FROM messages m
        WHERE m.conversation_id = c.id AND m.id > cm.last_read_id
        AND m.author_id IS DISTINCT FROM cm.user_id) AS unread,
    (SELECT COUNT(*) FROM messages m JOIN message_mentions mm ON mm.message_id = m.id AND mm.user_id = cm.user_id
        WHERE m.conversation_id = c.id AND m.id > cm.last_read_id) AS unread_mentions,
    (SELECT array_agg(x.user_id ORDER BY x.user_id) FROM conversation_members x
        WHERE x.conversation_id = c.id) AS members
FROM conversation_members cm
JOIN conversations c ON c.id = cm.conversation_id
LEFT JOIN LATERAL (
    SELECT u.* FROM conversation_members o JOIN users u ON u.id = o.user_id
    WHERE o.conversation_id = c.id AND o.user_id <> cm.user_id
    ORDER BY u.nom LIMIT 1
) other ON c.kind = 'direct'
LEFT JOIN LATERAL (
    SELECT * FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1
) lm ON TRUE
LEFT JOIN users la ON la.id = lm.author_id
WHERE cm.user_id = %(viewer)s
"""

ADMIN_VIEW_SQL = """
SELECT
    c.id, c.kind, c.nom, c.class_name, c.created_at,
    (SELECT string_agg(u.nom, ' ↔ ' ORDER BY u.nom) FROM conversation_members x
        JOIN users u ON u.id = x.user_id WHERE x.conversation_id = c.id) AS member_names,
    (SELECT array_agg(x.user_id ORDER BY x.user_id) FROM conversation_members x
        WHERE x.conversation_id = c.id) AS members,
    (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count,
    lm.contenu AS last_contenu,
    lm.type AS last_type,
    lm.payload AS last_payload,
    lm.created_at AS last_at,
    la.nom AS last_author_nom
FROM conversations c
LEFT JOIN LATERAL (
    SELECT * FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1
) lm ON TRUE
LEFT JOIN users la ON la.id = lm.author_id
WHERE c.establishment_id = %(establishment)s
"""


def _last_message(row: Row, viewer_id: str | None) -> Row | None:
    if row["last_at"] is None:
        return None
    mine = viewer_id is not None and row.get("last_author_id") == viewer_id
    return {
        "contenu": message_preview(row["last_type"], row["last_contenu"], row["last_payload"]),
        "type": row["last_type"],
        "expediteur": None if mine else row["last_author_nom"],
        "deMoi": mine,
        "horodatage": row["last_at"].isoformat(),
    }


def _group_subtitle(count: int, class_name: str | None = None) -> str:
    label = "Classe" if class_name else "Groupe"
    return f"{label} · {count} membre{'s' if count > 1 else ''}"


def _to_user_view(row: Row, viewer_id: str) -> Row:
    members = row["members"] or []
    if row["kind"] == "direct":
        nom = row["other_nom"] or "Conversation"
        subtitle = row["other_detail"] or ""
    else:
        nom = row["nom"] or "Groupe"
        subtitle = _group_subtitle(len(members), row["class_name"])
    return {
        "id": row["id"],
        "kind": row["kind"],
        "classe": row["class_name"],
        "nom": nom,
        "sousTitre": subtitle,
        "avatarInitials": initials(nom),
        "membres": members,
        "nonLus": row["unread"],
        "mentionsNonLues": row["unread_mentions"],
        "dernierMessage": _last_message(row, viewer_id),
        "dernierMessageA": (row["last_at"] or row["created_at"]).isoformat(),
        "sourdine": _mute_view(row["muted_until"]),
    }


def _mute_view(until: Any) -> str | None:
    if until is None:
        return None
    if until.year >= FOREVER_YEAR:
        return "toujours"
    return until.isoformat() if until > datetime.now(timezone.utc) else None


def _to_admin_view(row: Row) -> Row:
    members = row["members"] or []
    if row["kind"] == "direct":
        nom = row["member_names"] or "Conversation"
        subtitle = "Conversation privée"
    else:
        nom = row["nom"] or "Groupe"
        subtitle = _group_subtitle(len(members), row["class_name"])
    return {
        "id": row["id"],
        "kind": row["kind"],
        "classe": row["class_name"],
        "nom": nom,
        "sousTitre": subtitle,
        "avatarInitials": initials(nom),
        "membres": members,
        "nombreMessages": row["message_count"],
        "dernierMessage": _last_message(row, None),
        "dernierMessageA": (row["last_at"] or row["created_at"]).isoformat(),
    }


def list_for_user(conn: Connection, viewer_id: str) -> list[Row]:
    rows = conn.execute(
        USER_VIEW_SQL + " ORDER BY COALESCE(lm.created_at, c.created_at) DESC", {"viewer": viewer_id}
    ).fetchall()
    return [_to_user_view(row, viewer_id) for row in rows]


def get_for_user(conn: Connection, conversation_id: str, viewer_id: str) -> Row | None:
    row = conn.execute(
        USER_VIEW_SQL + " AND c.id = %(conversation)s",
        {"viewer": viewer_id, "conversation": conversation_id},
    ).fetchone()
    return _to_user_view(row, viewer_id) if row else None


def list_for_admin(conn: Connection, establishment_id: str) -> list[Row]:
    rows = conn.execute(
        ADMIN_VIEW_SQL + " ORDER BY COALESCE(lm.created_at, c.created_at) DESC", {"establishment": establishment_id}
    ).fetchall()
    return [_to_admin_view(row) for row in rows]


def get(conn: Connection, conversation_id: str) -> Row | None:
    return conn.execute("SELECT * FROM conversations WHERE id = %s", (conversation_id,)).fetchone()


def get_in(conn: Connection, establishment_id: str, conversation_id: str) -> Row | None:
    return conn.execute(
        "SELECT * FROM conversations WHERE id = %s AND establishment_id = %s", (conversation_id, establishment_id)
    ).fetchone()


def is_member(conn: Connection, conversation_id: str, user_id: str) -> bool:
    row = conn.execute(
        "SELECT 1 FROM conversation_members WHERE conversation_id = %s AND user_id = %s",
        (conversation_id, user_id),
    ).fetchone()
    return row is not None


def member_ids(conn: Connection, conversation_id: str) -> list[str]:
    rows = conn.execute(
        "SELECT user_id FROM conversation_members WHERE conversation_id = %s ORDER BY user_id",
        (conversation_id,),
    ).fetchall()
    return [row["user_id"] for row in rows]


def contacts_of(conn: Connection, user_id: str) -> list[str]:
    rows = conn.execute(
        "SELECT DISTINCT o.user_id FROM conversation_members mine"
        " JOIN conversation_members o ON o.conversation_id = mine.conversation_id"
        " WHERE mine.user_id = %s",
        (user_id,),
    ).fetchall()
    return [row["user_id"] for row in rows]


def find_direct(conn: Connection, first: str, second: str) -> Row | None:
    return conn.execute(
        "SELECT c.* FROM conversations c"
        " JOIN conversation_members a ON a.conversation_id = c.id AND a.user_id = %s"
        " JOIN conversation_members b ON b.conversation_id = c.id AND b.user_id = %s"
        " WHERE c.kind = 'direct'",
        (first, second),
    ).fetchone()


def create(
    conn: Connection,
    *,
    establishment_id: str,
    kind: str,
    members: list[str],
    nom: str | None = None,
    conversation_id: str | None = None,
    class_name: str | None = None,
) -> Row:
    prefix = "groupe" if kind == "group" else "conv"
    row = conn.execute(
        "INSERT INTO conversations (id, establishment_id, kind, nom, class_name) VALUES (%s, %s, %s, %s, %s)"
        " RETURNING *",
        (conversation_id or new_id(prefix, nom or "direct"), establishment_id, kind, nom, class_name),
    ).fetchone()
    assert row is not None
    set_members(conn, row["id"], members)
    return row


def set_members(conn: Connection, conversation_id: str, members: list[str]) -> None:
    conn.execute(
        "DELETE FROM conversation_members WHERE conversation_id = %s AND NOT (user_id = ANY(%s))",
        (conversation_id, list(members)),
    )
    for user_id in dict.fromkeys(members):
        conn.execute(
            "INSERT INTO conversation_members (conversation_id, user_id) VALUES (%s, %s) ON CONFLICT DO NOTHING",
            (conversation_id, user_id),
        )


def rename(conn: Connection, conversation_id: str, nom: str) -> None:
    conn.execute("UPDATE conversations SET nom = %s WHERE id = %s", (nom, conversation_id))


def delete(conn: Connection, conversation_id: str) -> bool:
    return conn.execute("DELETE FROM conversations WHERE id = %s", (conversation_id,)).rowcount > 0


def to_group(conn: Connection, row: Row) -> Row:
    return {
        "id": row["id"],
        "nom": row["nom"],
        "membres": member_ids(conn, row["id"]),
        "classe": row.get("class_name"),
    }


def list_groups(conn: Connection, establishment_id: str) -> list[Row]:
    rows = conn.execute(
        "SELECT * FROM conversations WHERE kind = 'group' AND establishment_id = %s ORDER BY nom",
        (establishment_id,),
    ).fetchall()
    return [to_group(conn, row) for row in rows]


def set_mute(conn: Connection, conversation_id: str, user_id: str, until: datetime | None) -> None:
    conn.execute(
        "UPDATE conversation_members SET muted_until = %s WHERE conversation_id = %s AND user_id = %s",
        (until, conversation_id, user_id),
    )


def muted_ids(conn: Connection, conversation_id: str) -> set[str]:
    rows = conn.execute(
        "SELECT user_id FROM conversation_members WHERE conversation_id = %s AND muted_until > now()",
        (conversation_id,),
    ).fetchall()
    return {row["user_id"] for row in rows}


def read_states(conn: Connection, conversation_id: str, exclude: str) -> list[Row]:
    rows = conn.execute(
        "SELECT u.id, u.nom, cm.last_read_id FROM conversation_members cm JOIN users u ON u.id = cm.user_id"
        " WHERE cm.conversation_id = %s AND cm.user_id <> %s ORDER BY u.nom",
        (conversation_id, exclude),
    ).fetchall()
    return [{"id": row["id"], "nom": row["nom"], "dernierLu": row["last_read_id"]} for row in rows]


def last_read_id(conn: Connection, conversation_id: str, user_id: str) -> int:
    row = conn.execute(
        "SELECT last_read_id FROM conversation_members WHERE conversation_id = %s AND user_id = %s",
        (conversation_id, user_id),
    ).fetchone()
    return int(row["last_read_id"]) if row else 0


def mark_read(conn: Connection, conversation_id: str, user_id: str, up_to: int | None = None) -> None:
    conn.execute(
        "UPDATE conversation_members SET last_read_id = GREATEST(last_read_id, COALESCE(%s::bigint,"
        " (SELECT MAX(id) FROM messages WHERE conversation_id = %s), 0))"
        " WHERE conversation_id = %s AND user_id = %s",
        (up_to, conversation_id, conversation_id, user_id),
    )


def unread_total(conn: Connection, user_id: str) -> int:
    row = conn.execute(
        "SELECT COUNT(*) AS total FROM conversation_members cm"
        " JOIN messages m ON m.conversation_id = cm.conversation_id AND m.id > cm.last_read_id"
        " WHERE cm.user_id = %s AND m.author_id IS DISTINCT FROM cm.user_id",
        (user_id,),
    ).fetchone()
    return int(row["total"])
