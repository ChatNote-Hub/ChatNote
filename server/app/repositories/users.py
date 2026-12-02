from __future__ import annotations

from typing import Any

from psycopg import Connection
from psycopg.types.json import Jsonb

from app.core.text import initials, new_id

Row = dict[str, Any]

EDITABLE_FIELDS = ("nom", "classe", "fonction", "login", "role")
ROLE_LABELS = {
    "eleve": "Élève",
    "parent": "Parent d'élève",
    "professeur": "Professeur",
    "personnel": "Personnel",
    "admin": "Administration",
}


def to_public(row: Row) -> Row:
    detail = row["classe"] if row["role"] == "eleve" else row["fonction"] or ROLE_LABELS.get(row["role"], "")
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


def get_in(conn: Connection, establishment_id: str, user_id: str) -> Row | None:
    return conn.execute(
        "SELECT * FROM users WHERE id = %s AND establishment_id = %s", (user_id, establishment_id)
    ).fetchone()


def get_by_login(conn: Connection, establishment_id: str, login: str) -> Row | None:
    return conn.execute(
        "SELECT * FROM users WHERE establishment_id = %s AND login = %s", (establishment_id, login.lower())
    ).fetchone()


def find_student(conn: Connection, establishment_id: str, nom: str, classe: str | None) -> Row | None:
    return conn.execute(
        "SELECT * FROM users WHERE establishment_id = %s AND role = 'eleve' AND lower(nom) = lower(%s)"
        " AND (%s::text IS NULL OR classe IS NULL OR classe = %s) ORDER BY login NULLS LAST LIMIT 1",
        (establishment_id, nom, classe, classe),
    ).fetchone()


def list_all(conn: Connection, establishment_id: str) -> list[Row]:
    return conn.execute(
        "SELECT * FROM users WHERE establishment_id = %s ORDER BY role, nom", (establishment_id,)
    ).fetchall()


def exist(conn: Connection, establishment_id: str, user_ids: list[str]) -> bool:
    wanted = set(user_ids)
    if not wanted:
        return True
    row = conn.execute(
        "SELECT COUNT(*) AS n FROM users WHERE establishment_id = %s AND id = ANY(%s)",
        (establishment_id, list(wanted)),
    ).fetchone()
    return bool(row) and row["n"] == len(wanted)


def create(
    conn: Connection,
    *,
    establishment_id: str,
    nom: str,
    role: str,
    classe: str | None = None,
    fonction: str | None = None,
    login: str | None = None,
    source: str = "local",
    user_id: str | None = None,
) -> Row:
    row = conn.execute(
        "INSERT INTO users (id, establishment_id, login, nom, classe, fonction, role, source)"
        " VALUES (%s, %s, %s, %s, %s, %s, %s, %s) RETURNING *",
        (
            user_id or new_id(role, nom),
            establishment_id,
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


def set_notification_prefs(conn: Connection, user_id: str, prefs: dict[str, bool]) -> None:
    conn.execute("UPDATE users SET notif_prefs = %s WHERE id = %s", (Jsonb(prefs), user_id))
