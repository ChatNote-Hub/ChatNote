from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Query
from psycopg import Connection

from app.api.deps import CurrentUser, get_conn, get_pronote_sessions, require_feature
from app.api.pronote_access import child_for, with_pronote
from app.services import demo_school_life, pronote
from app.services.pronote_sessions import PronoteSessions

router = APIRouter(tags=["school-life"])


@router.get("/vie-scolaire")
def school_life(
    periode: str | None = Query(default=None, max_length=60),
    enfant: str | None = Query(default=None, max_length=120),
    user: CurrentUser = Depends(require_feature("vie_scolaire")),
    conn: Connection = Depends(get_conn, scope="function"),
    pronote_sessions: PronoteSessions = Depends(get_pronote_sessions),
) -> dict:
    child = child_for(conn, user, enfant)
    if user["provider"] == "demo":
        return {"source": "demo", **demo_school_life.build(periode)}
    ref = child["pronote_ref"] if child else None
    view = with_pronote(
        conn,
        user,
        pronote_sessions,
        lambda identity: pronote.school_life(identity, periode, pronote.child_resource(identity, ref)),
    )
    return {"source": "pronote", **view}


@router.get("/cantine")
def canteen(
    jour: date | None = Query(default=None),
    user: CurrentUser = Depends(require_feature("vie_scolaire")),
    conn: Connection = Depends(get_conn, scope="function"),
    pronote_sessions: PronoteSessions = Depends(get_pronote_sessions),
) -> dict:
    day = jour or date.today()
    if user["provider"] == "demo":
        return {"source": "demo", "jours": demo_school_life.menus(day)}
    jours = with_pronote(conn, user, pronote_sessions, lambda identity: pronote.canteen(identity, day))
    return {"source": "pronote", "jours": jours}
