from __future__ import annotations

from typing import Literal
from urllib.parse import quote

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import Response
from psycopg import Connection

from app.api.deps import CurrentUser, current_user, get_conn, get_notifier, get_settings, get_storage, not_found
from app.api.routes.conversations import check_envelope
from app.api.schemas import EnvelopeIn
from app.core.config import Settings
from app.core.e2ee import ENCRYPTED
from app.realtime.notifier import Notifier
from app.repositories import access_log, attachments, conversations, messages, reports, vault
from app.services import media
from app.services.storage import LocalStorage

router = APIRouter(tags=["media"])

INLINE_KINDS = {"image", "vocal"}
ENCRYPTION_OVERHEAD = 1024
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
    check_envelope(conn, conversation_id, None)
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
    storage.save(storage_key, _seal(conn, conversation_id, storage_key, processed.data))
    if thumbnail_key and processed.thumbnail:
        storage.save(thumbnail_key, _seal(conn, conversation_id, thumbnail_key, processed.thumbnail))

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
            filename="",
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


@router.post("/conversations/{conversation_id}/medias-chiffres", status_code=status.HTTP_201_CREATED)
def upload_encrypted(
    conversation_id: str,
    background: BackgroundTasks,
    fichier: UploadFile = File(...),
    chiffre: str = Form(max_length=200_000),
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    settings: Settings = Depends(get_settings),
    storage: LocalStorage = Depends(get_storage),
    notifier: Notifier = Depends(get_notifier),
) -> dict:
    if not conversations.is_member(conn, conversation_id, user["id"]):
        raise not_found("Conversation")
    try:
        envelope = EnvelopeIn.model_validate_json(chiffre)
    except ValueError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Enveloppe chiffrée invalide.") from exc
    check_envelope(conn, conversation_id, envelope)
    data = _read_limited(fichier, settings.max_upload_bytes + ENCRYPTION_OVERHEAD)
    attachment_id = attachments.new_id()
    storage_key = storage.new_key(user["establishment_id"])
    storage.save(storage_key, _seal(conn, conversation_id, storage_key, data))
    try:
        message = messages.add(
            conn,
            conversation_id,
            user["id"],
            "",
            kind=ENCRYPTED,
            payload={**envelope.model_dump(), "pieceJointe": attachment_id},
        )
        attachments.create(
            conn,
            attachment_id=attachment_id,
            message_id=message["id"],
            kind=ENCRYPTED,
            filename="",
            content_type="application/octet-stream",
            size=len(data),
            storage_key=storage_key,
            thumbnail_key=None,
        )
    except Exception:
        storage.delete(storage_key)
        raise
    background.add_task(notifier.message_created, conversation_id, message["id"])
    return message


def _seal(conn: Connection, conversation_id: str, key: str, data: bytes) -> bytes:
    return vault.seal_bytes(conn, "conversation", conversation_id, data, f"file:{key}")


def _reported_access(conn: Connection, user: CurrentUser, found: dict) -> bool:
    if user["role"] != "admin":
        return False
    report = reports.open_for_message(conn, user["establishment_id"], found["message_id"])
    if report is None:
        return False
    access_log.record(
        conn,
        establishment_id=user["establishment_id"],
        actor=user,
        action="piece_jointe",
        report_id=report["id"],
        conversation_id=found["conversation_id"],
        message_ids=[found["message_id"]],
        subject_ids=[found["author_id"]] if found["author_id"] else [],
    )
    return True


@router.get("/medias/{attachment_id}")
def download(
    attachment_id: str,
    background: BackgroundTasks,
    variante: Literal["originale", "miniature"] = Query(default="originale"),
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    storage: LocalStorage = Depends(get_storage),
    notifier: Notifier = Depends(get_notifier),
) -> Response:
    found = attachments.get_with_context(conn, attachment_id)
    if found is None or found["establishment_id"] != user["establishment_id"]:
        raise not_found("Fichier")
    if not conversations.is_member(conn, found["conversation_id"], user["id"]):
        if not _reported_access(conn, user, found):
            raise not_found("Fichier")
        if found["author_id"]:
            background.add_task(notifier.content_accessed, [found["author_id"]])

    key = found["thumbnail_key"] if variante == "miniature" and found["thumbnail_key"] else found["storage_key"]
    if not storage.exists(key):
        raise not_found("Fichier")
    data = storage.path(key).read_bytes()
    if found["sealed"]:
        data = vault.open_bytes(conn, "conversation", found["conversation_id"], data, f"file:{key}")
    message = messages.get(conn, found["message_id"])
    filename = ((message or {}).get("payload") or {}).get("nom") or found["filename"] or "fichier"
    return Response(
        data,
        media_type=found["content_type"],
        headers={**SECURITY_HEADERS, "Content-Disposition": _disposition(found["kind"], filename)},
    )
