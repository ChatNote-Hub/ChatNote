from __future__ import annotations

import secrets
from typing import Any

from psycopg import Connection

Row = dict[str, Any]


def new_id() -> str:
    return secrets.token_urlsafe(16)


def create(
    conn: Connection,
    *,
    attachment_id: str,
    message_id: int,
    kind: str,
    filename: str,
    content_type: str,
    size: int,
    storage_key: str,
    thumbnail_key: str | None,
) -> None:
    conn.execute(
        "INSERT INTO attachments (id, message_id, kind, filename, content_type, size, storage_key, thumbnail_key,"
        " sealed) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, true)",
        (attachment_id, message_id, kind, filename, content_type, size, storage_key, thumbnail_key),
    )


def get_with_context(conn: Connection, attachment_id: str) -> Row | None:
    return conn.execute(
        "SELECT a.*, m.conversation_id, m.author_id, c.establishment_id FROM attachments a"
        " JOIN messages m ON m.id = a.message_id JOIN conversations c ON c.id = m.conversation_id"
        " WHERE a.id = %s",
        (attachment_id,),
    ).fetchone()


def storage_keys_for_message(conn: Connection, message_id: int) -> list[str]:
    rows = conn.execute(
        "SELECT storage_key, thumbnail_key FROM attachments WHERE message_id = %s", (message_id,)
    ).fetchall()
    return [key for row in rows for key in (row["storage_key"], row["thumbnail_key"]) if key]


def all_storage_keys(conn: Connection) -> set[str]:
    rows = conn.execute("SELECT storage_key, thumbnail_key FROM attachments").fetchall()
    return {key for row in rows for key in (row["storage_key"], row["thumbnail_key"]) if key}


def storage_keys_for_author(conn: Connection, author_id: str) -> list[str]:
    rows = conn.execute(
        "SELECT a.storage_key, a.thumbnail_key FROM attachments a JOIN messages m ON m.id = a.message_id"
        " WHERE m.author_id = %s",
        (author_id,),
    ).fetchall()
    return [key for row in rows for key in (row["storage_key"], row["thumbnail_key"]) if key]
