from __future__ import annotations

from typing import Any

from psycopg import Connection

Row = dict[str, Any]

LIST_SQL = """
SELECT a.id, a.titre, a.contenu, a.created_at, a.author_id, u.nom AS author_nom,
    COALESCE(json_agg(json_build_object(
        'id', c.id,
        'nom', c.nom,
        'membres', (SELECT COUNT(*) FROM conversation_members x WHERE x.conversation_id = c.id
            AND x.user_id IS DISTINCT FROM a.author_id),
        'lus', (SELECT COUNT(*) FROM conversation_members x WHERE x.conversation_id = c.id
            AND x.user_id IS DISTINCT FROM a.author_id AND x.last_read_id >= am.message_id)
    ) ORDER BY c.nom) FILTER (WHERE c.id IS NOT NULL), '[]') AS cibles
FROM announcements a
LEFT JOIN users u ON u.id = a.author_id
LEFT JOIN announcement_messages am ON am.announcement_id = a.id
LEFT JOIN conversations c ON c.id = am.conversation_id
WHERE a.establishment_id = %(establishment)s AND (%(author)s::text IS NULL OR a.author_id = %(author)s)
GROUP BY a.id, u.nom
ORDER BY a.created_at DESC
LIMIT %(limit)s
"""


def create(conn: Connection, establishment_id: str, author_id: str, titre: str, contenu: str) -> Row:
    row = conn.execute(
        "INSERT INTO announcements (establishment_id, author_id, titre, contenu) VALUES (%s, %s, %s, %s) RETURNING *",
        (establishment_id, author_id, titre, contenu),
    ).fetchone()
    assert row is not None
    return row


def attach(conn: Connection, announcement_id: int, conversation_id: str, message_id: int) -> None:
    conn.execute(
        "INSERT INTO announcement_messages (announcement_id, conversation_id, message_id) VALUES (%s, %s, %s)",
        (announcement_id, conversation_id, message_id),
    )


def to_view(row: Row) -> Row:
    targets = row["cibles"] or []
    return {
        "id": row["id"],
        "titre": row["titre"],
        "contenu": row["contenu"],
        "date": row["created_at"].isoformat(),
        "auteur": row["author_nom"],
        "cibles": targets,
        "destinataires": sum(target["membres"] for target in targets),
        "lus": sum(target["lus"] for target in targets),
    }


def list_for(conn: Connection, establishment_id: str, author_id: str | None, limit: int = 50) -> list[Row]:
    rows = conn.execute(LIST_SQL, {"establishment": establishment_id, "author": author_id, "limit": limit}).fetchall()
    return [to_view(row) for row in rows]
