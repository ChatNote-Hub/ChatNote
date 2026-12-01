from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from psycopg import Connection

from app.api.deps import CurrentUser, current_user, get_conn, not_found
from app.api.schemas import DirectConversationIn, MessageIn
from app.repositories import conversations, messages, users

router = APIRouter(prefix="/conversations", tags=["conversations"])


def _ensure_member(conn: Connection, conversation_id: str, user_id: str) -> None:
    if not conversations.is_member(conn, conversation_id, user_id):
        raise not_found("Conversation")


@router.get("")
def list_conversations(user: CurrentUser = Depends(current_user), conn: Connection = Depends(get_conn)) -> list[dict]:
    return conversations.list_for_user(conn, user["id"])


@router.post("", status_code=status.HTTP_201_CREATED)
def open_direct(
    body: DirectConversationIn,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn),
) -> dict:
    if body.membre_id == user["id"]:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Impossible d'ouvrir une conversation avec soi-même.")
    if users.get_in(conn, user["establishment_id"], body.membre_id) is None:
        raise not_found("Utilisateur")
    existing = conversations.find_direct(conn, user["id"], body.membre_id)
    row = existing or conversations.create(
        conn,
        establishment_id=user["establishment_id"],
        kind="direct",
        members=[user["id"], body.membre_id],
    )
    view = conversations.get_for_user(conn, row["id"], user["id"])
    assert view is not None
    return view


@router.get("/{conversation_id}/messages")
def list_messages(
    conversation_id: str,
    after: int = Query(default=0, ge=0),
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn),
) -> list[dict]:
    _ensure_member(conn, conversation_id, user["id"])
    return messages.list_for(conn, conversation_id, user["id"], after)


@router.post("/{conversation_id}/messages", status_code=status.HTTP_201_CREATED)
def send_message(
    conversation_id: str,
    body: MessageIn,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn),
) -> dict:
    _ensure_member(conn, conversation_id, user["id"])
    return messages.add(conn, conversation_id, user["id"], body.contenu)


@router.post("/{conversation_id}/read", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def mark_read(
    conversation_id: str,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn),
) -> None:
    _ensure_member(conn, conversation_id, user["id"])
    conversations.mark_read(conn, conversation_id, user["id"])
