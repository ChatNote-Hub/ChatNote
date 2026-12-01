from __future__ import annotations

from collections.abc import Callable
from typing import TypeVar

from fastapi import HTTPException, status
from psycopg import Connection

from app.api.deps import CurrentUser
from app.repositories import establishments
from app.services.pronote import PronoteIdentity, PronoteUnavailable
from app.services.pronote_sessions import PronoteSessions

T = TypeVar("T")

PRONOTE_DOWN = "PRONOTE est injoignable pour le moment."
SESSION_EXPIRED = "La session PRONOTE a expiré, reconnecte-toi pour y accéder."


def with_pronote(
    conn: Connection,
    user: CurrentUser,
    pronote_sessions: PronoteSessions,
    action: Callable[[PronoteIdentity], T],
) -> T:
    establishment = establishments.get(conn, user["establishment_id"])
    name = establishment["nom"] if establishment else ""
    try:
        identity = pronote_sessions.identity_for(conn, user["id"], user["token_hash"], name)
        if identity is None:
            raise HTTPException(status.HTTP_409_CONFLICT, SESSION_EXPIRED)
        return action(identity)
    except PronoteUnavailable as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, PRONOTE_DOWN) from exc
