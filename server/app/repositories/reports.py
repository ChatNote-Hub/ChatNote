from __future__ import annotations

from typing import Any

from psycopg import Connection

Row = dict[str, Any]

LIST_SQL = """
SELECT r.*, reporter.nom AS reporter_nom, target.nom AS target_nom, target.role AS target_role,
    handler.nom AS handler_nom, c.nom AS conversation_nom, c.kind AS conversation_kind,
    (r.message_id IS NOT NULL AND EXISTS (SELECT 1 FROM messages m WHERE m.id = r.message_id)) AS message_present
FROM reports r
LEFT JOIN users reporter ON reporter.id = r.reporter_id
LEFT JOIN users target ON target.id = r.target_user_id
LEFT JOIN users handler ON handler.id = r.handled_by
LEFT JOIN conversations c ON c.id = r.conversation_id
"""


def create(conn: Connection, **fields: Any) -> Row:
    columns = ", ".join(fields)
    placeholders = ", ".join(["%s"] * len(fields))
    row = conn.execute(
        f"INSERT INTO reports ({columns}) VALUES ({placeholders}) RETURNING *", tuple(fields.values())
    ).fetchone()
    assert row is not None
    return row


def find_open(conn: Connection, reporter_id: str, message_id: int | None, target_user_id: str | None) -> Row | None:
    return conn.execute(
        "SELECT * FROM reports WHERE reporter_id = %s AND status = 'ouvert'"
        " AND message_id IS NOT DISTINCT FROM %s AND target_user_id IS NOT DISTINCT FROM %s",
        (reporter_id, message_id, target_user_id),
    ).fetchone()


def to_view(row: Row) -> Row:
    return {
        "id": row["id"],
        "motif": row["reason"],
        "details": row["details"],
        "statut": row["status"],
        "date": row["created_at"].isoformat(),
        "signalePar": row["reporter_nom"],
        "cible": {"id": row["target_user_id"], "nom": row["target_nom"], "role": row["target_role"]}
        if row["target_user_id"]
        else None,
        "message": {
            "id": row["message_id"],
            "extrait": row["message_excerpt"],
            "present": row["message_present"],
        }
        if row["message_excerpt"] is not None
        else None,
        "conversation": {"id": row["conversation_id"], "nom": row["conversation_nom"], "kind": row["conversation_kind"]}
        if row["conversation_id"]
        else None,
        "traitePar": row["handler_nom"],
        "traiteLe": row["handled_at"].isoformat() if row["handled_at"] else None,
    }


def list_for(conn: Connection, establishment_id: str, status: str | None) -> list[Row]:
    rows = conn.execute(
        LIST_SQL + " WHERE r.establishment_id = %s AND (%s::text IS NULL OR r.status = %s)"
        " ORDER BY r.status = 'ouvert' DESC, r.created_at DESC LIMIT 200",
        (establishment_id, status, status),
    ).fetchall()
    return [to_view(row) for row in rows]


def get_in(conn: Connection, establishment_id: str, report_id: int) -> Row | None:
    return conn.execute(
        LIST_SQL + " WHERE r.establishment_id = %s AND r.id = %s", (establishment_id, report_id)
    ).fetchone()


def resolve(conn: Connection, report_id: int, status: str, handler_id: str) -> None:
    conn.execute(
        "UPDATE reports SET status = %s, handled_by = %s, handled_at = now() WHERE id = %s",
        (status, handler_id, report_id),
    )


def open_count(conn: Connection, establishment_id: str) -> int:
    row = conn.execute(
        "SELECT COUNT(*) AS n FROM reports WHERE establishment_id = %s AND status = 'ouvert'", (establishment_id,)
    ).fetchone()
    return int(row["n"]) if row else 0
