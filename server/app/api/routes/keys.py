from __future__ import annotations

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from psycopg import Connection

from app.api.deps import CurrentUser, current_user, get_conn, get_notifier, not_found
from app.api.schemas import KeyBackupUpdateIn, KeyIn
from app.core.e2ee import InvalidPublicKey, check_public_key
from app.realtime.notifier import Notifier
from app.repositories import conversations, user_keys, users

router = APIRouter(prefix="/cles", tags=["e2ee"])


def _public_view(row: dict) -> dict:
    return {"utilisateurId": row["user_id"], "version": row["version"], "clePublique": row["public_key"]}


@router.get("/moi")
def my_key(user: CurrentUser = Depends(current_user), conn: Connection = Depends(get_conn, scope="function")) -> dict:
    row = user_keys.current(conn, user["id"])
    if row is None:
        raise not_found("Clé")
    return {**_public_view(row), "sauvegarde": row["backup"]}


@router.put("/moi", status_code=status.HTTP_201_CREATED)
def create_key(
    body: KeyIn,
    background: BackgroundTasks,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    notifier: Notifier = Depends(get_notifier),
) -> dict:
    try:
        public_key = check_public_key(body.cle_publique)
    except InvalidPublicKey as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc
    version = user_keys.add(conn, user["id"], public_key, body.sauvegarde.model_dump())
    background.add_task(notifier.keys_changed, user["id"], conversations.contacts_of(conn, user["id"]))
    return {"version": version}


@router.put("/moi/sauvegarde", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def update_backup(
    body: KeyBackupUpdateIn,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
) -> None:
    current = user_keys.current(conn, user["id"])
    if current is None or current["version"] != body.version:
        raise HTTPException(status.HTTP_409_CONFLICT, "Cette clé n'est plus la clé actuelle.")
    user_keys.update_backup(conn, user["id"], body.version, body.sauvegarde.model_dump())


def _visible(conn: Connection, viewer: CurrentUser, user_id: str) -> None:
    if users.get_in(conn, viewer["establishment_id"], user_id) is None:
        raise not_found("Clé")


@router.get("/{user_id}")
def public_key(
    user_id: str, viewer: CurrentUser = Depends(current_user), conn: Connection = Depends(get_conn, scope="function")
) -> dict:
    _visible(conn, viewer, user_id)
    row = user_keys.current(conn, user_id)
    if row is None:
        raise not_found("Clé")
    return _public_view(row)


@router.get("/{user_id}/{version}")
def public_key_version(
    user_id: str,
    version: int,
    viewer: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
) -> dict:
    _visible(conn, viewer, user_id)
    row = user_keys.get(conn, user_id, version)
    if row is None:
        raise not_found("Clé")
    return _public_view(row)
