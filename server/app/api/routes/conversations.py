from __future__ import annotations

from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from psycopg import Connection

from app.api.deps import CurrentUser, current_user, get_conn, get_notifier, not_found
from app.api.schemas import (
    DirectConversationIn,
    HomeworkMessageIn,
    LessonMessageIn,
    MessageIn,
    PollMessageIn,
    TextMessageIn,
    TimetableMessageIn,
    VoteIn,
)
from app.core.roles import can_contact
from app.realtime.notifier import Notifier
from app.repositories import conversations, families, messages, polls, users

router = APIRouter(prefix="/conversations", tags=["conversations"])


def _ensure_member(conn: Connection, conversation_id: str, user_id: str) -> None:
    if not conversations.is_member(conn, conversation_id, user_id):
        raise not_found("Conversation")


def _content(body: MessageIn) -> dict[str, Any]:
    if isinstance(body, LessonMessageIn):
        return {"kind": "cours", "payload": body.cours.model_dump(mode="json")}
    if isinstance(body, TimetableMessageIn):
        return {"kind": "emploi_du_temps", "payload": {"jours": [day.model_dump(mode="json") for day in body.jours]}}
    if isinstance(body, HomeworkMessageIn):
        return {"kind": "devoir", "payload": body.devoir.model_dump(mode="json", by_alias=True)}
    if isinstance(body, PollMessageIn):
        poll = body.sondage
        return {
            "kind": "sondage",
            "payload": {"question": poll.question},
            "poll": {
                "question": poll.question,
                "options": poll.options,
                "anonymous": poll.anonyme,
                "multiple": poll.multiple,
                "closes_at": poll.cloture_a,
            },
        }
    if isinstance(body, TextMessageIn) and body.mention_tous:
        return {"kind": "texte", "payload": {"mentionTous": True}}
    return {"kind": "texte"}


def _mentioned(conn: Connection, conversation_id: str, author_id: str, body: MessageIn) -> list[str]:
    if not isinstance(body, TextMessageIn) or not (body.mentions or body.mention_tous):
        return []
    members = set(conversations.member_ids(conn, conversation_id)) - {author_id}
    wanted = set(body.mentions) - {author_id}
    if not wanted <= members:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "On ne peut mentionner que les membres de la conversation.")
    if body.mention_tous:
        conversation = conversations.get(conn, conversation_id)
        if conversation is None or conversation["kind"] != "group":
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "@tous n'est possible que dans un groupe.")
        wanted |= members
    return sorted(wanted)


def _poll_or_404(conn: Connection, conversation_id: str, message_id: int) -> tuple[dict, dict]:
    message = messages.get(conn, message_id)
    poll = polls.get(conn, message_id) if message else None
    if message is None or poll is None or message["conversation_id"] != conversation_id:
        raise not_found("Sondage")
    return message, poll


def _poll_view(conn: Connection, message_id: int, viewer_id: str) -> dict:
    return polls.views(conn, [message_id], viewer_id)[message_id]


@router.get("")
def list_conversations(
    user: CurrentUser = Depends(current_user), conn: Connection = Depends(get_conn, scope="function")
) -> list[dict]:
    return conversations.list_for_user(conn, user["id"])


@router.post("", status_code=status.HTTP_201_CREATED)
def open_direct(
    body: DirectConversationIn,
    background: BackgroundTasks,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    notifier: Notifier = Depends(get_notifier),
) -> dict:
    if body.membre_id == user["id"]:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Impossible d'ouvrir une conversation avec soi-même.")
    target = users.get_in(conn, user["establishment_id"], body.membre_id)
    if target is None:
        raise not_found("Utilisateur")
    if not can_contact(user, target, families.family_of(conn, user["id"])):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Vous ne pouvez pas écrire à cette personne.")
    existing = conversations.find_direct(conn, user["id"], body.membre_id)
    if existing is None:
        background.add_task(notifier.users_changed, [user["id"], body.membre_id])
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
    conn: Connection = Depends(get_conn, scope="function"),
) -> list[dict]:
    _ensure_member(conn, conversation_id, user["id"])
    return messages.list_for(conn, conversation_id, user["id"], after)


@router.post("/{conversation_id}/messages", status_code=status.HTTP_201_CREATED)
def send_message(
    conversation_id: str,
    body: MessageIn,
    background: BackgroundTasks,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    notifier: Notifier = Depends(get_notifier),
) -> dict:
    _ensure_member(conn, conversation_id, user["id"])
    mentioned = _mentioned(conn, conversation_id, user["id"], body)
    message = messages.add(conn, conversation_id, user["id"], body.contenu, mentioned=mentioned, **_content(body))
    background.add_task(notifier.message_created, conversation_id, message["id"])
    return message


@router.get("/{conversation_id}/sondages")
def list_polls(
    conversation_id: str,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
) -> dict[str, dict]:
    _ensure_member(conn, conversation_id, user["id"])
    return messages.poll_views(conn, conversation_id, user["id"])


@router.post("/{conversation_id}/sondages/{message_id}/vote")
def vote(
    conversation_id: str,
    message_id: int,
    body: VoteIn,
    background: BackgroundTasks,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    notifier: Notifier = Depends(get_notifier),
) -> dict:
    _ensure_member(conn, conversation_id, user["id"])
    _, poll = _poll_or_404(conn, conversation_id, message_id)
    if polls.is_closed(poll):
        raise HTTPException(status.HTTP_409_CONFLICT, "Ce sondage est clos.")
    if not set(body.options) <= polls.option_ids(conn, message_id):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Réponse inconnue pour ce sondage.")
    if not poll["multiple"] and len(set(body.options)) > 1:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Ce sondage n'accepte qu'une seule réponse.")
    polls.vote(conn, message_id, user["id"], body.options)
    background.add_task(notifier.poll_changed, conversation_id, message_id)
    return _poll_view(conn, message_id, user["id"])


@router.post("/{conversation_id}/sondages/{message_id}/cloture")
def close_poll(
    conversation_id: str,
    message_id: int,
    background: BackgroundTasks,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    notifier: Notifier = Depends(get_notifier),
) -> dict:
    _ensure_member(conn, conversation_id, user["id"])
    message, _ = _poll_or_404(conn, conversation_id, message_id)
    if message["author_id"] != user["id"] and user["role"] != "admin":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Seul l'auteur du sondage peut le clore.")
    polls.close(conn, message_id)
    background.add_task(notifier.poll_changed, conversation_id, message_id)
    return _poll_view(conn, message_id, user["id"])


@router.post("/{conversation_id}/read", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def mark_read(
    conversation_id: str,
    background: BackgroundTasks,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    notifier: Notifier = Depends(get_notifier),
) -> None:
    _ensure_member(conn, conversation_id, user["id"])
    conversations.mark_read(conn, conversation_id, user["id"])
    background.add_task(notifier.read_changed, user["id"], conversation_id)
