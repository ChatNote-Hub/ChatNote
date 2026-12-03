from __future__ import annotations

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from psycopg import Connection

from app.api.deps import CurrentUser, current_user, get_conn, get_notifier, not_found
from app.api.schemas import ReportIn
from app.core.e2ee import ENCRYPTED
from app.core.previews import message_preview
from app.realtime.notifier import Notifier
from app.repositories import blocks, conversations, messages, reports, users

router = APIRouter(tags=["safety"])


@router.get("/blocages")
def list_blocks(user: CurrentUser = Depends(current_user), conn: Connection = Depends(get_conn, scope="function")):
    return blocks.list_for(conn, user["id"])


@router.put("/blocages/{target_id}", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def block(
    target_id: str,
    background: BackgroundTasks,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    notifier: Notifier = Depends(get_notifier),
) -> None:
    if target_id == user["id"]:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Vous ne pouvez pas vous bloquer vous-même.")
    if users.get_in(conn, user["establishment_id"], target_id) is None:
        raise not_found("Utilisateur")
    blocks.block(conn, user["id"], target_id)
    background.add_task(notifier.users_changed, [user["id"]])


@router.delete("/blocages/{target_id}", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def unblock(
    target_id: str,
    background: BackgroundTasks,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    notifier: Notifier = Depends(get_notifier),
) -> None:
    blocks.unblock(conn, user["id"], target_id)
    background.add_task(notifier.users_changed, [user["id"]])


def _report_content(message: dict | None, body: ReportIn) -> dict:
    if message is None:
        return {"details": body.details, "extrait": None, "pieceJointe": None}
    if message["type"] == ENCRYPTED:
        return {"details": body.details, "extrait": body.extrait or "", "pieceJointe": None, "chiffre": True}
    return {
        "details": body.details,
        "extrait": message_preview(message["type"], message["contenu"], message["payload"])[:500],
        "pieceJointe": (message["payload"] or {}).get("pieceJointe"),
    }


@router.post("/signalements", status_code=status.HTTP_201_CREATED)
def report(
    body: ReportIn,
    background: BackgroundTasks,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    notifier: Notifier = Depends(get_notifier),
) -> dict:
    message = None
    if body.cible == "message":
        message = messages.get(conn, body.message_id or 0)
        if message is None or not conversations.is_member(conn, message["conversation_id"], user["id"]):
            raise not_found("Message")
        target_id = message["author_id"]
    else:
        target = users.get_in(conn, user["establishment_id"], body.utilisateur_id or "")
        if target is None:
            raise not_found("Utilisateur")
        target_id = target["id"]
    if target_id == user["id"]:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Vous ne pouvez pas vous signaler vous-même.")
    message_id = message["id"] if message else None
    existing = reports.find_open(conn, user["id"], message_id, target_id)
    if existing is None:
        reports.create(
            conn,
            establishment_id=user["establishment_id"],
            reporter_id=user["id"],
            target_user_id=target_id,
            message_id=message_id,
            conversation_id=message["conversation_id"] if message else None,
            reason=body.motif,
            sealed=_report_content(message, body),
        )
        background.add_task(notifier.report_created, user["establishment_id"])
    return {"recu": True}
