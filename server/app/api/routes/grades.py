from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from psycopg import Connection

from app.api.deps import CurrentUser, get_conn, get_pronote_sessions, require_feature
from app.api.pronote_access import child_for, with_pronote
from app.repositories import pronote_seen
from app.services import demo_grades, pronote
from app.services.pronote_sessions import PronoteSessions

router = APIRouter(prefix="/notes", tags=["grades"])


@router.get("")
def grades(
    periode: str | None = Query(default=None, max_length=60),
    enfant: str | None = Query(default=None, max_length=120),
    apercu: bool = Query(default=False),
    user: CurrentUser = Depends(require_feature("notes")),
    conn: Connection = Depends(get_conn, scope="function"),
    pronote_sessions: PronoteSessions = Depends(get_pronote_sessions),
) -> dict:
    child = child_for(conn, user, enfant)
    if user["provider"] == "demo":
        view = {"source": "demo", **demo_grades.build(periode)}
    else:
        ref = child["pronote_ref"] if child else None
        view = {
            "source": "pronote",
            **with_pronote(
                conn,
                user,
                pronote_sessions,
                lambda identity: pronote.grades(identity, periode, pronote.child_resource(identity, ref)),
            ),
        }
    if apercu:
        return {**view, "nouvelles": []}
    student_key = child["id"] if child else user["id"]
    had_baseline = pronote_seen.has_baseline(conn, user["id"], student_key, "notes")
    fresh = pronote_seen.remember(conn, user["id"], student_key, "notes", [grade["id"] for grade in view["notes"]])
    view["nouvelles"] = sorted(fresh) if had_baseline else []
    return view
