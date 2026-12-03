from __future__ import annotations

import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Response
from psycopg import Connection

from app.api.deps import CurrentUser, current_user, get_conn, get_settings
from app.core import notification_prefs
from app.core.config import Settings
from app.core.e2ee import ENCRYPTED
from app.repositories import access_log, reports, vault

router = APIRouter(prefix="/confidentialite", tags=["privacy"])

ENCRYPTED_NOTE = "Chiffré de bout en bout : seuls tes appareils peuvent le lire."

MY_MESSAGES_SQL = """
SELECT m.id, m.conversation_id, m.type, m.sealed, m.contenu, m.payload, m.created_at, m.edited_at,
    COALESCE(c.nom, 'Conversation privée') AS conversation_nom
FROM messages m JOIN conversations c ON c.id = m.conversation_id
WHERE m.author_id = %s ORDER BY m.id
"""


@router.get("")
def overview(
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    settings: Settings = Depends(get_settings),
) -> dict:
    return {
        "acces": access_log.list_for_subject(conn, user["id"]),
        "conservationJours": settings.retention_days,
        "apercu": notification_prefs.resolve(user["notif_prefs"])["apercu"],
    }


def _my_messages(conn: Connection, user_id: str) -> list[dict]:
    rows = vault.reveal(conn, conn.execute(MY_MESSAGES_SQL, (user_id,)).fetchall())
    return [
        {
            "conversation": row["conversation_nom"],
            "date": row["created_at"].isoformat(),
            "modifie": row["edited_at"] is not None,
            "type": row["type"],
            "contenu": ENCRYPTED_NOTE if row["type"] == ENCRYPTED else row["contenu"],
            "fichier": None if row["type"] == ENCRYPTED else (row["payload"] or {}).get("nom"),
        }
        for row in rows
    ]


def _my_reports(conn: Connection, user_id: str) -> list[dict]:
    rows = conn.execute("SELECT * FROM reports WHERE reporter_id = %s ORDER BY id", (user_id,)).fetchall()
    return [
        {
            "date": row["created_at"].isoformat(),
            "motif": row["reason"],
            "statut": row["status"],
            **reports.reveal(conn, row),
        }
        for row in rows
    ]


@router.get("/export")
def export(
    user: CurrentUser = Depends(current_user), conn: Connection = Depends(get_conn, scope="function")
) -> Response:
    data = {
        "exporteLe": datetime.now(timezone.utc).isoformat(),
        "profil": {
            "nom": user["nom"],
            "role": user["role"],
            "classe": user["classe"],
            "fonction": user["fonction"],
            "identifiant": user["login"],
            "creeLe": user["created_at"].isoformat() if user.get("created_at") else None,
        },
        "preferencesNotifications": notification_prefs.resolve(user["notif_prefs"]),
        "messages": _my_messages(conn, user["id"]),
        "signalementsEnvoyes": _my_reports(conn, user["id"]),
        "accesAMesMessages": access_log.list_for_subject(conn, user["id"], limit=10_000),
    }
    return Response(
        json.dumps(data, ensure_ascii=False, indent=2),
        media_type="application/json",
        headers={
            "Content-Disposition": 'attachment; filename="chatnote-mes-donnees.json"',
            "Cache-Control": "no-store",
        },
    )
