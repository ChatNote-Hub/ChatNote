from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from psycopg import Connection, errors

from app.api.deps import CurrentUser, get_conn, not_found, require_admin
from app.api.schemas import GroupIn, GroupPatch, UserIn, UserPatch
from app.repositories import conversations, messages, users

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin)])


def _login_taken() -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, "Cet identifiant PRONOTE est déjà utilisé.")


def _ensure_users(conn: Connection, ids: list[str]) -> None:
    if not users.exist(conn, ids):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Un des membres n'existe pas.")


def _group_or_404(conn: Connection, group_id: str) -> dict:
    row = conversations.get(conn, group_id)
    if row is None or row["kind"] != "group":
        raise not_found("Groupe")
    return row


@router.get("/users")
def list_users(conn: Connection = Depends(get_conn)) -> list[dict]:
    return [users.to_admin(row) for row in users.list_all(conn)]


@router.post("/users", status_code=status.HTTP_201_CREATED)
def create_user(body: UserIn, conn: Connection = Depends(get_conn)) -> dict:
    try:
        row = users.create(
            conn,
            nom=body.nom,
            role=body.role,
            classe=body.classe or None,
            fonction=body.fonction or None,
            login=body.identifiant or None,
        )
    except errors.UniqueViolation as exc:
        raise _login_taken() from exc
    return users.to_admin(row)


@router.patch("/users/{user_id}")
def update_user(
    user_id: str,
    body: UserPatch,
    admin: CurrentUser = Depends(require_admin),
    conn: Connection = Depends(get_conn),
) -> dict:
    changes = {key: value or None for key, value in body.model_dump(exclude_unset=True).items()}
    if "identifiant" in changes:
        changes["login"] = changes.pop("identifiant")
    if changes.get("nom") is None:
        changes.pop("nom", None)
    if changes.get("role") is None:
        changes.pop("role", None)
    if user_id == admin["id"] and changes.get("role", "admin") != "admin":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Vous ne pouvez pas retirer votre propre rôle.")
    try:
        row = users.update(conn, user_id, changes)
    except errors.UniqueViolation as exc:
        raise _login_taken() from exc
    if row is None:
        raise not_found("Utilisateur")
    return users.to_admin(row)


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def delete_user(
    user_id: str,
    admin: CurrentUser = Depends(require_admin),
    conn: Connection = Depends(get_conn),
) -> None:
    if user_id == admin["id"]:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Vous ne pouvez pas supprimer votre propre compte.")
    if not users.delete(conn, user_id):
        raise not_found("Utilisateur")


@router.get("/groups")
def list_groups(conn: Connection = Depends(get_conn)) -> list[dict]:
    return conversations.list_groups(conn)


@router.post("/groups", status_code=status.HTTP_201_CREATED)
def create_group(body: GroupIn, conn: Connection = Depends(get_conn)) -> dict:
    _ensure_users(conn, body.membres)
    row = conversations.create(conn, kind="group", nom=body.nom, members=body.membres)
    return conversations.to_group(conn, row)


@router.patch("/groups/{group_id}")
def update_group(group_id: str, body: GroupPatch, conn: Connection = Depends(get_conn)) -> dict:
    row = _group_or_404(conn, group_id)
    if body.nom:
        conversations.rename(conn, group_id, body.nom)
    if body.membres is not None:
        _ensure_users(conn, body.membres)
        conversations.set_members(conn, group_id, body.membres)
    return conversations.to_group(conn, conversations.get(conn, group_id) or row)


@router.delete("/groups/{group_id}", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def delete_group(group_id: str, conn: Connection = Depends(get_conn)) -> None:
    _group_or_404(conn, group_id)
    conversations.delete(conn, group_id)


@router.get("/conversations")
def list_conversations(conn: Connection = Depends(get_conn)) -> list[dict]:
    return conversations.list_for_admin(conn)


@router.get("/conversations/{conversation_id}/messages")
def list_messages(conversation_id: str, conn: Connection = Depends(get_conn)) -> list[dict]:
    if conversations.get(conn, conversation_id) is None:
        raise not_found("Conversation")
    return messages.list_for(conn, conversation_id, None)


@router.delete("/messages/{message_id}", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def delete_message(message_id: int, conn: Connection = Depends(get_conn)) -> None:
    if not messages.delete(conn, message_id):
        raise not_found("Message")
