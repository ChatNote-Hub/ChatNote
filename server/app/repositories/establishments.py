from __future__ import annotations

import re
from typing import Any
from urllib.parse import urlparse

from psycopg import Connection

from app.core.config import DEMO_ESTABLISHMENT_ID
from app.core.text import slugify

Row = dict[str, Any]

INDEX_HOST = re.compile(r"^([0-9a-z]+)\.index-education\.net$")


def id_for_url(pronote_url: str) -> str:
    parsed = urlparse(pronote_url)
    host = (parsed.hostname or "").lower()
    match = INDEX_HOST.match(host)
    found = match.group(1) if match else slugify(f"{host}{parsed.path}")[:60]
    return f"pronote-{found}" if found == DEMO_ESTABLISHMENT_ID else found


def to_public(row: Row) -> Row:
    return {"id": row["id"], "nom": row["nom"], "ville": row["ville"], "pronoteUrl": row["pronote_url"]}


def get(conn: Connection, establishment_id: str) -> Row | None:
    return conn.execute("SELECT * FROM establishments WHERE id = %s", (establishment_id,)).fetchone()


def upsert(conn: Connection, *, establishment_id: str, nom: str, ville: str | None, pronote_url: str | None) -> Row:
    row = conn.execute(
        "INSERT INTO establishments (id, nom, ville, pronote_url) VALUES (%s, %s, %s, %s)"
        " ON CONFLICT (id) DO UPDATE SET nom = EXCLUDED.nom,"
        " ville = COALESCE(EXCLUDED.ville, establishments.ville),"
        " pronote_url = COALESCE(EXCLUDED.pronote_url, establishments.pronote_url)"
        " RETURNING *",
        (establishment_id, nom, ville, pronote_url),
    ).fetchone()
    assert row is not None
    return row
