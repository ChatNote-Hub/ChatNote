from __future__ import annotations

from datetime import date, timedelta

from fastapi import APIRouter, Depends, Query
from psycopg import Connection

from app.api.deps import CurrentUser, current_user, get_conn, get_pronote_sessions
from app.api.pronote_access import with_pronote
from app.services import demo_timetable, pronote
from app.services.pronote_sessions import PronoteSessions

router = APIRouter(prefix="/timetable", tags=["timetable"])


def _monday(day: date) -> date:
    return day - timedelta(days=day.weekday())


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
    jours = with_pronote(conn, user, pronote_sessions, lambda identity: pronote.timetable(identity, first_day, days))
    return {"source": "pronote", "debut": first_day.isoformat(), "jours": jours}
