from __future__ import annotations

from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status
from psycopg import Connection

from app.api.deps import CurrentUser, current_user, get_conn, get_pronote_sessions
from app.repositories import establishments
from app.services import demo_timetable, pronote
from app.services.pronote import PronoteUnavailable
from app.services.pronote_sessions import PronoteSessions

router = APIRouter(prefix="/timetable", tags=["timetable"])

PRONOTE_DOWN = "PRONOTE est injoignable pour le moment."
SESSION_EXPIRED = "La session PRONOTE a expiré, reconnectez-vous pour voir l'emploi du temps."


def _monday(day: date) -> date:
    return day - timedelta(days=day.weekday())


def _pronote_days(
    conn: Connection, user: CurrentUser, pronote_sessions: PronoteSessions, first_day: date, days: int
) -> list[dict]:
    establishment = establishments.get(conn, user["establishment_id"])
    name = establishment["nom"] if establishment else ""
    try:
        identity = pronote_sessions.identity_for(conn, user["id"], user["token_hash"], name)
        if identity is None:
            raise HTTPException(status.HTTP_409_CONFLICT, SESSION_EXPIRED)
        return pronote.timetable(identity, first_day, days)
    except PronoteUnavailable as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, PRONOTE_DOWN) from exc


@router.get("")
def timetable(
    start: date | None = Query(default=None),
    days: int = Query(default=7, ge=1, le=31),
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    pronote_sessions: PronoteSessions = Depends(get_pronote_sessions),
) -> dict:
    first_day = start or _monday(date.today())
    if user["provider"] == "demo":
        jours = demo_timetable.build(first_day, days) if user["role"] == "eleve" else []
        return {"source": "demo", "debut": first_day.isoformat(), "jours": jours}
    jours = _pronote_days(conn, user, pronote_sessions, first_day, days)
    return {"source": "pronote", "debut": first_day.isoformat(), "jours": jours}
