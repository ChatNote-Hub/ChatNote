from __future__ import annotations

from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status
from psycopg import Connection

from app.api.deps import CurrentUser, current_user, get_conn, get_pronote_sessions
from app.api.pronote_access import with_pronote
from app.api.schemas import HomeworkDoneIn
from app.repositories import homework_marks
from app.services import demo_homework, pronote
from app.services.pronote_sessions import PronoteSessions

router = APIRouter(prefix="/devoirs", tags=["homework"])

DEFAULT_DAYS = 14
MAX_DAYS = 62


def _demo_list(conn: Connection, user: CurrentUser, start: date, end: date) -> list[dict]:
    if user["role"] != "eleve":
        return []
    items = demo_homework.build(start, end)
    marks = homework_marks.done_ids(conn, user["id"], [item["id"] for item in items])
    return [{**item, "fait": marks.get(item["id"], item["fait"])} for item in items]


@router.get("")
def list_homework(
    start: date | None = Query(default=None),
    days: int = Query(default=DEFAULT_DAYS, ge=1, le=MAX_DAYS),
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    pronote_sessions: PronoteSessions = Depends(get_pronote_sessions),
) -> dict:
    first = start or date.today()
    last = first + timedelta(days=days - 1)
    if user["provider"] == "demo":
        return {
            "source": "demo",
            "debut": first.isoformat(),
            "fin": last.isoformat(),
            "devoirs": _demo_list(conn, user, first, last),
        }
    items = with_pronote(conn, user, pronote_sessions, lambda identity: pronote.homework(identity, first, last))
    return {"source": "pronote", "debut": first.isoformat(), "fin": last.isoformat(), "devoirs": items}


@router.post("/fait", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def mark_done(
    body: HomeworkDoneIn,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    pronote_sessions: PronoteSessions = Depends(get_pronote_sessions),
) -> None:
    if user["provider"] == "demo":
        if not body.id.startswith("demo-"):
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Devoir introuvable.")
        homework_marks.mark(conn, user["id"], body.id, body.fait)
        return
    with_pronote(conn, user, pronote_sessions, lambda identity: pronote.set_homework_done(identity, body.id, body.fait))
