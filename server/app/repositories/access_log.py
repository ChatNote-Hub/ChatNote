from __future__ import annotations

from typing import Any

from psycopg import Connection

Row = dict[str, Any]

VISIBLE_TO_SUBJECTS = ("contexte", "piece_jointe", "suppression")


def record(
    conn: Connection,
    *,
    establishment_id: str,
    actor: dict,
    action: str,
    report_id: int | None,
    conversation_id: str | None,
    message_ids: list[int],
    subject_ids: list[str],
) -> None:
    conn.execute(
        "INSERT INTO content_access_log (establishment_id, actor_id, actor_nom, action, report_id, conversation_id,"
        " message_ids, subject_ids) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
        (
            establishment_id,
            actor["id"],
            actor["nom"],
            action,
            report_id,
            conversation_id,
            message_ids,
            sorted(set(subject_ids)),
        ),
    )


def _view(row: Row) -> Row:
    return {
        "id": row["id"],
        "action": row["action"],
        "par": row["actor_nom"],
        "signalement": row["report_id"],
        "messages": len(row["message_ids"]),
        "personnes": len(row["subject_ids"]),
        "date": row["created_at"].isoformat(),
    }


def list_for_establishment(conn: Connection, establishment_id: str, limit: int = 200) -> list[Row]:
    rows = conn.execute(
        "SELECT * FROM content_access_log WHERE establishment_id = %s ORDER BY id DESC LIMIT %s",
        (establishment_id, limit),
    ).fetchall()
    return [_view(row) for row in rows]


def list_for_subject(conn: Connection, user_id: str, limit: int = 100) -> list[Row]:
    rows = conn.execute(
        "SELECT * FROM content_access_log WHERE %s = ANY(subject_ids) AND action = ANY(%s) ORDER BY id DESC LIMIT %s",
        (user_id, list(VISIBLE_TO_SUBJECTS), limit),
    ).fetchall()
    return [{key: value for key, value in _view(row).items() if key != "personnes"} for row in rows]
