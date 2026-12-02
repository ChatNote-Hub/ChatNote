from __future__ import annotations

from typing import Any

from psycopg import Connection

Row = dict[str, Any]

EMOJIS = ("👍", "❤️", "😂", "😮", "😢", "🙏", "🎉", "🔥")


def toggle(conn: Connection, message_id: int, user_id: str, emoji: str) -> None:
    removed = conn.execute(
        "DELETE FROM message_reactions WHERE message_id = %s AND user_id = %s AND emoji = %s",
        (message_id, user_id, emoji),
    ).rowcount
    if not removed:
        conn.execute(
            "INSERT INTO message_reactions (message_id, user_id, emoji) VALUES (%s, %s, %s)",
            (message_id, user_id, emoji),
        )


def for_messages(conn: Connection, message_ids: list[int], viewer_id: str | None) -> dict[int, list[Row]]:
    if not message_ids:
        return {}
    rows = conn.execute(
        "SELECT r.message_id, r.emoji, r.user_id, u.nom FROM message_reactions r"
        " JOIN users u ON u.id = r.user_id WHERE r.message_id = ANY(%s) ORDER BY r.created_at",
        (message_ids,),
    ).fetchall()
    grouped: dict[int, dict[str, Row]] = {}
    for row in rows:
        entry = grouped.setdefault(row["message_id"], {}).setdefault(
            row["emoji"], {"emoji": row["emoji"], "total": 0, "moi": False, "noms": []}
        )
        entry["total"] += 1
        entry["noms"].append(row["nom"])
        entry["moi"] = entry["moi"] or row["user_id"] == viewer_id
    return {message_id: list(by_emoji.values()) for message_id, by_emoji in grouped.items()}
