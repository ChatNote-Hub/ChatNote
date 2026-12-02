from __future__ import annotations

from typing import Any

from psycopg import Connection

Row = dict[str, Any]


def children_of(conn: Connection, parent_id: str) -> list[Row]:
    return conn.execute(
        "SELECT u.*, pc.pronote_ref FROM parent_children pc JOIN users u ON u.id = pc.child_id"
        " WHERE pc.parent_id = %s ORDER BY u.nom",
        (parent_id,),
    ).fetchall()


def parents_of(conn: Connection, child_id: str) -> list[str]:
    rows = conn.execute("SELECT parent_id FROM parent_children WHERE child_id = %s", (child_id,)).fetchall()
    return [row["parent_id"] for row in rows]


def family_of(conn: Connection, user_id: str) -> set[str]:
    rows = conn.execute(
        "SELECT child_id AS id FROM parent_children WHERE parent_id = %s"
        " UNION SELECT parent_id FROM parent_children WHERE child_id = %s",
        (user_id, user_id),
    ).fetchall()
    return {row["id"] for row in rows}


def set_children(conn: Connection, parent_id: str, child_ids: list[str]) -> None:
    conn.execute("DELETE FROM parent_children WHERE parent_id = %s", (parent_id,))
    for child_id in dict.fromkeys(child_ids):
        conn.execute(
            "INSERT INTO parent_children (parent_id, child_id) VALUES (%s, %s) ON CONFLICT DO NOTHING",
            (parent_id, child_id),
        )


def link(conn: Connection, parent_id: str, child_id: str, pronote_ref: str | None = None) -> None:
    conn.execute(
        "INSERT INTO parent_children (parent_id, child_id, pronote_ref) VALUES (%s, %s, %s)"
        " ON CONFLICT (parent_id, child_id) DO UPDATE SET pronote_ref = COALESCE(EXCLUDED.pronote_ref,"
        " parent_children.pronote_ref)",
        (parent_id, child_id, pronote_ref),
    )


def child_of(conn: Connection, parent_id: str, child_id: str) -> Row | None:
    return conn.execute(
        "SELECT u.*, pc.pronote_ref FROM parent_children pc JOIN users u ON u.id = pc.child_id"
        " WHERE pc.parent_id = %s AND pc.child_id = %s",
        (parent_id, child_id),
    ).fetchone()


def to_view(row: Row) -> Row:
    return {"id": row["id"], "nom": row["nom"], "classe": row["classe"]}
