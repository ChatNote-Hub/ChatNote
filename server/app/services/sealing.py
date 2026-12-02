from __future__ import annotations

import json

from psycopg import Connection

from app.repositories import vault
from app.services.storage import LocalStorage

BATCH = 500


def _poll_texts(conn: Connection, message_id: int) -> dict:
    poll = conn.execute("SELECT question FROM polls WHERE message_id = %s", (message_id,)).fetchone()
    if poll is None:
        return {}
    options = conn.execute(
        "SELECT label FROM poll_options WHERE message_id = %s ORDER BY position", (message_id,)
    ).fetchall()
    return {"question": poll["question"], "options": [row["label"] for row in options]}


def _messages(conn: Connection) -> int:
    count = 0
    while True:
        rows = conn.execute(
            "SELECT id, conversation_id, type, contenu, payload FROM messages"
            " WHERE sealed IS NULL ORDER BY id LIMIT %s",
            (BATCH,),
        ).fetchall()
        if not rows:
            return count
        for row in rows:
            payload = row["payload"]
            if row["type"] == "sondage":
                payload = {**(payload or {}), **_poll_texts(conn, row["id"])}
                conn.execute("UPDATE polls SET question = '' WHERE message_id = %s", (row["id"],))
                conn.execute("UPDATE poll_options SET label = '' WHERE message_id = %s", (row["id"],))
            sealed = vault.seal_message(conn, row["conversation_id"], row["id"], row["contenu"], payload)
            conn.execute(
                "UPDATE messages SET sealed = %s, contenu = '', payload = NULL WHERE id = %s", (sealed, row["id"])
            )
        conn.commit()
        count += len(rows)


def _reports(conn: Connection) -> int:
    rows = conn.execute("SELECT * FROM reports WHERE excerpt_sealed IS NULL").fetchall()
    for row in rows:
        content = json.dumps({"extrait": row["message_excerpt"], "details": row["details"]}, ensure_ascii=False)
        blob = vault.seal_text(conn, "establishment", row["establishment_id"], content, f"report:{row['id']}")
        conn.execute(
            "UPDATE reports SET excerpt_sealed = %s, message_excerpt = NULL, details = '' WHERE id = %s",
            (blob, row["id"]),
        )
    conn.commit()
    return len(rows)


def _attachments(conn: Connection, storage: LocalStorage) -> int:
    rows = conn.execute(
        "SELECT a.*, m.conversation_id FROM attachments a JOIN messages m ON m.id = a.message_id WHERE NOT a.sealed"
    ).fetchall()
    for row in rows:
        for key in (row["storage_key"], row["thumbnail_key"]):
            if key and storage.exists(key):
                data = storage.path(key).read_bytes()
                storage.save(key, vault.seal_bytes(conn, "conversation", row["conversation_id"], data, f"file:{key}"))
        conn.execute("UPDATE attachments SET sealed = true, filename = '' WHERE id = %s", (row["id"],))
        conn.commit()
    return len(rows)


def seal_legacy(conn: Connection, storage: LocalStorage) -> dict[str, int]:
    return {
        "messages": _messages(conn),
        "signalements": _reports(conn),
        "fichiers": _attachments(conn, storage),
    }
