from __future__ import annotations

from typing import Literal
from urllib.parse import quote

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from psycopg import Connection

from app.api.deps import CurrentUser, current_user, get_conn, get_notifier, get_settings, get_storage, not_found
from app.core.config import Settings
from app.realtime.notifier import Notifier
from app.repositories import attachments, conversations, messages
from app.services import media
from app.services.storage import LocalStorage

router = APIRouter(tags=["media"])

INLINE_KINDS = {"image", "vocal"}
SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cache-Control": "private, max-age=86400",
}


def _read_limited(upload: UploadFile, limit: int) -> bytes:
    data = upload.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(
            status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, f"Fichier trop lourd ({limit // (1024 * 1024)} Mo maximum)."
        )
    return data


def _disposition(kind: str, filename: str) -> str:
    mode = "inline" if kind in INLINE_KINDS else "attachment"
    ascii_name = filename.encode("ascii", "ignore").decode() or "fichier"
    return f"{mode}; filename=\"{ascii_name}\"; filename*=UTF-8''{quote(filename)}"


@router.post("/conversations/{conversation_id}/medias", status_code=status.HTTP_201_CREATED)
def upload(
    conversation_id: str,
    background: BackgroundTasks,
    fichier: UploadFile = File(...),
    kind: Literal["image", "fichier", "vocal"] = Form(alias="type"),
    contenu: str = Form(default="", max_length=4000),
    duree_ms: int | None = Form(default=None, alias="dureeMs", ge=0),
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    settings: Settings = Depends(get_settings),
    storage: LocalStorage = Depends(get_storage),
    notifier: Notifier = Depends(get_notifier),
) -> dict:
    if not conversations.is_member(conn, conversation_id, user["id"]):
        raise not_found("Conversation")
    data = _read_limited(fichier, settings.max_upload_bytes)
    try:
        processed = media.process(
            kind,
            data,
            fichier.filename or "",
            duration_ms=duree_ms,
            max_voice_seconds=settings.max_voice_seconds,
        )
    except media.MediaRejected as exc:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, str(exc)) from exc

    attachment_id = attachments.new_id()
    storage_key = storage.new_key(user["establishment_id"])
    thumbnail_key = storage.new_key(user["establishment_id"]) if processed.thumbnail else None
    storage.save(storage_key, processed.data)
    if thumbnail_key and processed.thumbnail:
        storage.save(thumbnail_key, processed.thumbnail)

    payload = {
        "pieceJointe": attachment_id,
        "nom": processed.filename,
        "taille": len(processed.data),
        "mime": processed.content_type,
        **processed.details,
    }
    try:
        message = messages.add(
            conn,
            conversation_id,
            user["id"],
            contenu.strip(),
            kind=processed.kind,
            payload=payload,
        )
        attachments.create(
            conn,
            attachment_id=attachment_id,
            message_id=message["id"],
            kind=processed.kind,
            filename=processed.filename,
            content_type=processed.content_type,
            size=len(processed.data),
            storage_key=storage_key,
            thumbnail_key=thumbnail_key,
        )
    except Exception:
        for key in (storage_key, thumbnail_key):
            if key:
                storage.delete(key)
        raise
    background.add_task(notifier.message_created, conversation_id, message["id"])
    return message


@router.get("/medias/{attachment_id}")
def download(
    attachment_id: str,
    variante: Literal["originale", "miniature"] = Query(default="originale"),
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    storage: LocalStorage = Depends(get_storage),
) -> FileResponse:
    found = attachments.get_with_context(conn, attachment_id)
    if found is None or found["establishment_id"] != user["establishment_id"]:
        raise not_found("Fichier")
    if user["role"] != "admin" and not conversations.is_member(conn, found["conversation_id"], user["id"]):
        raise not_found("Fichier")

    key = found["thumbnail_key"] if variante == "miniature" and found["thumbnail_key"] else found["storage_key"]
    if not storage.exists(key):
        raise not_found("Fichier")
    return FileResponse(
        storage.path(key),
        media_type=found["content_type"],
        headers={**SECURITY_HEADERS, "Content-Disposition": _disposition(found["kind"], found["filename"])},
    )
