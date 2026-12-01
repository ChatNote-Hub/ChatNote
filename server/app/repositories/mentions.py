from __future__ import annotations

from collections import defaultdict
from typing import Any

from psycopg import Connection

Row = dict[str, Any]


def save(conn: Connection, message_id: int, user_ids: list[str]) -> None:
    for user_id in dict.fromkeys(user_ids):
        conn.execute(
            "INSERT INTO message_mentions (message_id, user_id) VALUES (%s, %s) ON CONFLICT DO NOTHING",
            (message_id, user_id),
        )


def for_messages(conn: Connection, message_ids: list[int]) -> dict[int, list[Row]]:
    if not message_ids:
        return {}
    rows = conn.execute(
        "SELECT mm.message_id, u.id, u.nom FROM message_mentions mm JOIN users u ON u.id = mm.user_id"
        " WHERE mm.message_id = ANY(%s) ORDER BY u.nom",
        (message_ids,),
    ).fetchall()
    found: dict[int, list[Row]] = defaultdict(list)
    for row in rows:
        found[row["message_id"]].append({"id": row["id"], "nom": row["nom"]})
    return found


def user_ids(conn: Connection, message_id: int) -> set[str]:
    rows = conn.execute("SELECT user_id FROM message_mentions WHERE message_id = %s", (message_id,)).fetchall()
    return {row["user_id"] for row in rows}
