from __future__ import annotations

from datetime import date, timedelta

from fastapi import APIRouter, Depends, Query
from psycopg import Connection

from app.api.deps import CurrentUser, get_conn, get_pronote_sessions, require_feature
from app.api.pronote_access import child_for, with_pronote
from app.services import demo_timetable, pronote
from app.services.pronote_sessions import PronoteSessions

router = APIRouter(prefix="/timetable", tags=["timetable"])


def _monday(day: date) -> date:
    return day - timedelta(days=day.weekday())


@router.get("")
def timetable(
    start: date | None = Query(default=None),
    days: int = Query(default=7, ge=1, le=31),
    enfant: str | None = Query(default=None, max_length=120),
    user: CurrentUser = Depends(require_feature("emploi_du_temps")),
    conn: Connection = Depends(get_conn, scope="function"),
    pronote_sessions: PronoteSessions = Depends(get_pronote_sessions),
) -> dict:
    first_day = start or _monday(date.today())
    child = child_for(conn, user, enfant)
    if user["provider"] == "demo":
        return {"source": "demo", "debut": first_day.isoformat(), "jours": demo_timetable.build(first_day, days)}
    ref = child["pronote_ref"] if child else None
    jours = with_pronote(
        conn,
        user,
        pronote_sessions,
        lambda identity: pronote.timetable(identity, first_day, days, pronote.child_resource(identity, ref)),
    )
    return {"source": "pronote", "debut": first_day.isoformat(), "jours": jours}
