from __future__ import annotations

from typing import Any

from psycopg import Connection

from app.core.text import initials, new_id

Row = dict[str, Any]

EDITABLE_FIELDS = ("nom", "classe", "fonction", "login", "role")


def to_public(row: Row) -> Row:
    detail = row["classe"] if row["role"] == "eleve" else row["fonction"]
    return {
        "id": row["id"],
        "nom": row["nom"],
        "classe": row["classe"],
        "fonction": row["fonction"],
        "detail": detail or "",
        "role": row["role"],
        "avatarInitials": initials(row["nom"]),
    }


def to_admin(row: Row) -> Row:
    return {**to_public(row), "identifiant": row["login"], "source": row["source"]}


def get(conn: Connection, user_id: str) -> Row | None:
    return conn.execute("SELECT * FROM users WHERE id = %s", (user_id,)).fetchone()


def get_by_login(conn: Connection, login: str) -> Row | None:
    return conn.execute("SELECT * FROM users WHERE login = %s", (login.lower(),)).fetchone()


def list_all(conn: Connection) -> list[Row]:
    return conn.execute("SELECT * FROM users ORDER BY role, nom").fetchall()


def exist(conn: Connection, user_ids: list[str]) -> bool:
    if not user_ids:
        return True
    row = conn.execute(
        "SELECT COUNT(*) AS n FROM users WHERE id = ANY(%s)", (list(set(user_ids)),)
    ).fetchone()
    return bool(row) and row["n"] == len(set(user_ids))


def create(
    conn: Connection,
    *,
    nom: str,
    role: str,
    classe: str | None = None,
    fonction: str | None = None,
    login: str | None = None,
    source: str = "local",
    user_id: str | None = None,
) -> Row:
    row = conn.execute(
        "INSERT INTO users (id, login, nom, classe, fonction, role, source)"
        " VALUES (%s, %s, %s, %s, %s, %s, %s) RETURNING *",
        (
            user_id or new_id(role, nom),
            login.lower() if login else None,
            nom,
            classe,
            fonction,
            role,
            source,
        ),
    ).fetchone()
    assert row is not None
    return row


def update(conn: Connection, user_id: str, changes: Row) -> Row | None:
    fields = {key: value for key, value in changes.items() if key in EDITABLE_FIELDS}
    if fields.get("login"):
        fields["login"] = fields["login"].lower()
    if not fields:
        return get(conn, user_id)
    assignments = ", ".join(f"{key} = %s" for key in fields)
    return conn.execute(
        f"UPDATE users SET {assignments} WHERE id = %s RETURNING *",
        (*fields.values(), user_id),
    ).fetchone()


def delete(conn: Connection, user_id: str) -> bool:
    deleted = conn.execute("DELETE FROM users WHERE id = %s", (user_id,)).rowcount > 0
    conn.execute(
        "DELETE FROM conversations c WHERE c.kind = 'direct' AND"
        " (SELECT COUNT(*) FROM conversation_members m WHERE m.conversation_id = c.id) < 2"
    )
    return deleted
