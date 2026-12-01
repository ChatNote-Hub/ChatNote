from __future__ import annotations

from psycopg import Connection

from app.core.text import new_id
from app.repositories import conversations


def _current_groups(conn: Connection, establishment_id: str, user_id: str) -> list[dict]:
    return conn.execute(
        "SELECT c.id, c.class_name FROM conversations c"
        " JOIN conversation_members m ON m.conversation_id = c.id AND m.user_id = %s"
        " WHERE c.establishment_id = %s AND c.class_name IS NOT NULL",
        (user_id, establishment_id),
    ).fetchall()


def _group_for(conn: Connection, establishment_id: str, class_name: str) -> str:
    conn.execute(
        "INSERT INTO conversations (id, establishment_id, kind, nom, class_name) VALUES (%s, %s, 'group', %s, %s)"
        " ON CONFLICT (establishment_id, class_name) WHERE class_name IS NOT NULL DO NOTHING",
        (new_id("classe", class_name), establishment_id, class_name, class_name),
    )
    row = conn.execute(
        "SELECT id FROM conversations WHERE establishment_id = %s AND class_name = %s",
        (establishment_id, class_name),
    ).fetchone()
    assert row is not None
    return row["id"]


def sync(conn: Connection, establishment_id: str, user_id: str, class_name: str | None) -> set[str]:
    wanted = (class_name or "").strip() or None
    affected: set[str] = set()
    for group in _current_groups(conn, establishment_id, user_id):
        if group["class_name"] != wanted:
            affected |= set(conversations.member_ids(conn, group["id"]))
            conn.execute(
                "DELETE FROM conversation_members WHERE conversation_id = %s AND user_id = %s",
                (group["id"], user_id),
            )
    if wanted is None:
        return affected
    group_id = _group_for(conn, establishment_id, wanted)
    joined = conn.execute(
        "INSERT INTO conversation_members (conversation_id, user_id) VALUES (%s, %s) ON CONFLICT DO NOTHING",
        (group_id, user_id),
    ).rowcount
    if joined:
        affected |= set(conversations.member_ids(conn, group_id))
    return affected
