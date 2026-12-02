from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timezone
from typing import Any

from psycopg import Connection

Row = dict[str, Any]


def create(
    conn: Connection,
    message_id: int,
    *,
    question: str,
    options: list[str],
    anonymous: bool,
    multiple: bool,
    closes_at: datetime | None,
) -> None:
    conn.execute(
        "INSERT INTO polls (message_id, question, anonymous, multiple, closes_at) VALUES (%s, '', %s, %s, %s)",
        (message_id, anonymous, multiple, closes_at),
    )
    for position in range(len(options)):
        conn.execute(
            "INSERT INTO poll_options (message_id, position, label) VALUES (%s, %s, '')",
            (message_id, position),
        )


def get(conn: Connection, message_id: int) -> Row | None:
    return conn.execute("SELECT * FROM polls WHERE message_id = %s", (message_id,)).fetchone()


def is_closed(poll: Row) -> bool:
    if poll["closed_at"] is not None:
        return True
    return poll["closes_at"] is not None and poll["closes_at"] <= datetime.now(timezone.utc)


def option_ids(conn: Connection, message_id: int) -> set[int]:
    rows = conn.execute("SELECT id FROM poll_options WHERE message_id = %s", (message_id,)).fetchall()
    return {row["id"] for row in rows}


def vote(conn: Connection, message_id: int, user_id: str, chosen: list[int]) -> None:
    conn.execute("DELETE FROM poll_votes WHERE message_id = %s AND user_id = %s", (message_id, user_id))
    for option_id in dict.fromkeys(chosen):
        conn.execute(
            "INSERT INTO poll_votes (option_id, message_id, user_id) VALUES (%s, %s, %s)",
            (option_id, message_id, user_id),
        )


def close(conn: Connection, message_id: int) -> None:
    conn.execute("UPDATE polls SET closed_at = now() WHERE message_id = %s AND closed_at IS NULL", (message_id,))


def views(
    conn: Connection, message_ids: list[int], viewer_id: str | None, texts: dict[int, dict | None]
) -> dict[int, Row]:
    if not message_ids:
        return {}
    polls = conn.execute("SELECT * FROM polls WHERE message_id = ANY(%s)", (message_ids,)).fetchall()
    options = conn.execute(
        "SELECT o.id, o.message_id, o.position, COUNT(v.user_id) AS votes FROM poll_options o"
        " LEFT JOIN poll_votes v ON v.option_id = o.id WHERE o.message_id = ANY(%s)"
        " GROUP BY o.id ORDER BY o.message_id, o.position",
        (message_ids,),
    ).fetchall()
    voters = conn.execute(
        "SELECT v.message_id, v.option_id, v.user_id, u.nom FROM poll_votes v JOIN users u ON u.id = v.user_id"
        " WHERE v.message_id = ANY(%s) ORDER BY v.voted_at",
        (message_ids,),
    ).fetchall()

    names_by_option: dict[int, list[str]] = defaultdict(list)
    voters_by_poll: dict[int, set[str]] = defaultdict(set)
    mine_by_poll: dict[int, list[int]] = defaultdict(list)
    for row in voters:
        names_by_option[row["option_id"]].append(row["nom"])
        voters_by_poll[row["message_id"]].add(row["user_id"])
        if row["user_id"] == viewer_id:
            mine_by_poll[row["message_id"]].append(row["option_id"])

    options_by_poll: dict[int, list[Row]] = defaultdict(list)
    for row in options:
        options_by_poll[row["message_id"]].append(row)

    result = {}
    for poll in polls:
        message_id = poll["message_id"]
        text = texts.get(message_id) or {}
        labels = text.get("options") or []
        result[message_id] = {
            "question": text.get("question", ""),
            "anonyme": poll["anonymous"],
            "multiple": poll["multiple"],
            "clotureA": poll["closes_at"].isoformat() if poll["closes_at"] else None,
            "cloture": is_closed(poll),
            "votants": len(voters_by_poll[message_id]),
            "mesVotes": mine_by_poll[message_id],
            "options": [
                {
                    "id": option["id"],
                    "label": labels[option["position"]] if option["position"] < len(labels) else "",
                    "votes": option["votes"],
                    "votants": None if poll["anonymous"] else names_by_option[option["id"]],
                }
                for option in options_by_poll[message_id]
            ],
        }
    return result
