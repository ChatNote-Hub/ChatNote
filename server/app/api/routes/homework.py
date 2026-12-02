from __future__ import annotations

from datetime import date, timedelta
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from psycopg import Connection

from app.api.deps import CurrentUser, get_conn, get_pronote_sessions, get_settings, require_feature
from app.api.pronote_access import child_for, with_pronote
from app.api.schemas import HomeworkDoneIn
from app.core.config import Settings
from app.repositories import homework_marks
from app.services import demo_files, demo_homework, pronote
from app.services.media import safe_filename
from app.services.pronote import AttachmentNotFound, AttachmentTooLarge
from app.services.pronote_sessions import PronoteSessions

router = APIRouter(prefix="/devoirs", tags=["homework"])

DEFAULT_DAYS = 14
MAX_DAYS = 62
SAFE_TYPES = {
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/gif",
    "image/webp",
    "text/plain",
    "application/zip",
    "application/msword",
    "application/vnd.ms-excel",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/vnd.oasis.opendocument.text",
    "application/vnd.oasis.opendocument.spreadsheet",
    "application/vnd.oasis.opendocument.presentation",
}
SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cache-Control": "private, no-store",
}


def _demo_list(conn: Connection, student_id: str, start: date, end: date) -> list[dict]:
    items = demo_homework.build(start, end)
    marks = homework_marks.done_ids(conn, student_id, [item["id"] for item in items])
    return [{**item, "fait": marks.get(item["id"], item["fait"])} for item in items]


@router.get("")
def list_homework(
    start: date | None = Query(default=None),
    days: int = Query(default=DEFAULT_DAYS, ge=1, le=MAX_DAYS),
    enfant: str | None = Query(default=None, max_length=120),
    user: CurrentUser = Depends(require_feature("devoirs")),
    conn: Connection = Depends(get_conn, scope="function"),
    pronote_sessions: PronoteSessions = Depends(get_pronote_sessions),
) -> dict:
    first = start or date.today()
    last = first + timedelta(days=days - 1)
    child = child_for(conn, user, enfant)
    if user["provider"] == "demo":
        return {
            "source": "demo",
            "debut": first.isoformat(),
            "fin": last.isoformat(),
            "devoirs": _demo_list(conn, child["id"] if child else user["id"], first, last),
        }
    ref = child["pronote_ref"] if child else None
    items = with_pronote(
        conn,
        user,
        pronote_sessions,
        lambda identity: pronote.homework(identity, first, last, pronote.child_resource(identity, ref)),
    )
    return {"source": "pronote", "debut": first.isoformat(), "fin": last.isoformat(), "devoirs": items}


@router.post("/fait", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def mark_done(
    body: HomeworkDoneIn,
    user: CurrentUser = Depends(require_feature("devoirs")),
    conn: Connection = Depends(get_conn, scope="function"),
    pronote_sessions: PronoteSessions = Depends(get_pronote_sessions),
) -> None:
    if user["role"] != "eleve":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Seul l'élève peut cocher ses devoirs.")
    if user["provider"] == "demo":
        if not body.id.startswith("demo-"):
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Devoir introuvable.")
        homework_marks.mark(conn, user["id"], body.id, body.fait)
        return
    with_pronote(conn, user, pronote_sessions, lambda identity: pronote.set_homework_done(identity, body.id, body.fait))


def _file_response(name: str, content_type: str, data: bytes) -> Response:
    filename = safe_filename(name, "piece-jointe")
    ascii_name = filename.encode("ascii", "ignore").decode() or "piece-jointe"
    disposition = f"attachment; filename=\"{ascii_name}\"; filename*=UTF-8''{quote(filename)}"
    media_type = content_type if content_type in SAFE_TYPES else "application/octet-stream"
    return Response(data, media_type=media_type, headers={**SECURITY_HEADERS, "Content-Disposition": disposition})


@router.get("/fichier")
def download_file(
    file_id: str = Query(alias="id", min_length=1, max_length=200),
    user: CurrentUser = Depends(require_feature("devoirs")),
    conn: Connection = Depends(get_conn, scope="function"),
    pronote_sessions: PronoteSessions = Depends(get_pronote_sessions),
    settings: Settings = Depends(get_settings),
) -> Response:
    if user["provider"] == "demo":
        found = demo_files.get(file_id)
        if found is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Fichier introuvable.")
        name, data = found
        return _file_response(name, "application/pdf", data)
    try:
        content = with_pronote(
            conn,
            user,
            pronote_sessions,
            lambda identity: pronote.download_attachment(identity, file_id, settings.max_upload_bytes * 2),
        )
    except AttachmentNotFound as exc:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND, "Fichier introuvable : recharge la liste des devoirs puis réessaie."
        ) from exc
    except AttachmentTooLarge as exc:
        raise HTTPException(
            status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Fichier trop lourd : ouvre-le depuis PRONOTE."
        ) from exc
    return _file_response(content.name, content.content_type, content.data)
