from __future__ import annotations

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from psycopg import Connection, errors

from app.api.deps import CurrentUser, get_conn, get_notifier, get_storage, not_found, require_admin
from app.api.schemas import GroupIn, GroupPatch, ReportDecisionIn, UserIn, UserPatch
from app.core.previews import message_preview
from app.realtime.notifier import Notifier
from app.repositories import access_log, attachments, conversations, families, messages, reports, stats, users
from app.services.storage import LocalStorage

router = APIRouter(prefix="/admin", tags=["admin"])

CONTEXT_SIZE = 5


def _login_taken() -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, "Cet identifiant PRONOTE est déjà utilisé.")


def _ensure_users(conn: Connection, establishment_id: str, ids: list[str]) -> None:
    if not users.exist(conn, establishment_id, ids):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Un des membres n'existe pas.")


def _admin_view(conn: Connection, row: dict) -> dict:
    view = users.to_admin(row)
    if row["role"] == "parent":
        view["enfants"] = [child["id"] for child in families.children_of(conn, row["id"])]
    return view


def _save_children(conn: Connection, establishment_id: str, parent: dict, child_ids: list[str] | None) -> None:
    if child_ids is None:
        return
    if parent["role"] != "parent":
        families.set_children(conn, parent["id"], [])
        return
    for child_id in child_ids:
        child = users.get_in(conn, establishment_id, child_id)
        if child is None or child["role"] != "eleve":
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Un des enfants n'est pas un élève de l'établissement.")
    families.set_children(conn, parent["id"], child_ids)


@router.get("/overview")
def overview(
    admin: CurrentUser = Depends(require_admin), conn: Connection = Depends(get_conn, scope="function")
) -> dict:
    return stats.overview(conn, admin["establishment_id"])


def _user_or_404(conn: Connection, establishment_id: str, user_id: str) -> dict:
    row = users.get_in(conn, establishment_id, user_id)
    if row is None:
        raise not_found("Utilisateur")
    return row


def _conversation_or_404(conn: Connection, establishment_id: str, conversation_id: str) -> dict:
    row = conversations.get_in(conn, establishment_id, conversation_id)
    if row is None:
        raise not_found("Conversation")
    return row


def _group_or_404(conn: Connection, establishment_id: str, group_id: str) -> dict:
    row = conversations.get_in(conn, establishment_id, group_id)
    if row is None or row["kind"] != "group":
        raise not_found("Groupe")
    return row


@router.get("/users")
def list_users(
    admin: CurrentUser = Depends(require_admin), conn: Connection = Depends(get_conn, scope="function")
) -> list[dict]:
    return [_admin_view(conn, row) for row in users.list_all(conn, admin["establishment_id"])]


@router.post("/users", status_code=status.HTTP_201_CREATED)
def create_user(
    body: UserIn, admin: CurrentUser = Depends(require_admin), conn: Connection = Depends(get_conn, scope="function")
) -> dict:
    try:
        row = users.create(
            conn,
            establishment_id=admin["establishment_id"],
            nom=body.nom,
            role=body.role,
            classe=body.classe or None,
            fonction=body.fonction or None,
            login=body.identifiant or None,
        )
    except errors.UniqueViolation as exc:
        raise _login_taken() from exc
    _save_children(conn, admin["establishment_id"], row, body.enfants)
    return _admin_view(conn, row)


@router.patch("/users/{user_id}")
def update_user(
    user_id: str,
    body: UserPatch,
    admin: CurrentUser = Depends(require_admin),
    conn: Connection = Depends(get_conn, scope="function"),
) -> dict:
    _user_or_404(conn, admin["establishment_id"], user_id)
    changes = {key: value or None for key, value in body.model_dump(exclude_unset=True).items() if key != "enfants"}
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
    _save_children(conn, admin["establishment_id"], row, body.enfants if row["role"] == "parent" else [])
    return _admin_view(conn, row)


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def delete_user(
    user_id: str,
    background: BackgroundTasks,
    admin: CurrentUser = Depends(require_admin),
    conn: Connection = Depends(get_conn, scope="function"),
    storage: LocalStorage = Depends(get_storage),
    notifier: Notifier = Depends(get_notifier),
) -> None:
    if user_id == admin["id"]:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Vous ne pouvez pas supprimer votre propre compte.")
    _user_or_404(conn, admin["establishment_id"], user_id)
    affected = conversations.contacts_of(conn, user_id)
    keys = attachments.storage_keys_for_author(conn, user_id)
    messages.delete_by_author(conn, user_id)
    users.delete(conn, user_id)
    conn.commit()
    for key in keys:
        storage.delete(key)
    background.add_task(notifier.users_changed, affected)


@router.get("/groups")
def list_groups(
    admin: CurrentUser = Depends(require_admin), conn: Connection = Depends(get_conn, scope="function")
) -> list[dict]:
    return conversations.list_groups(conn, admin["establishment_id"])


@router.post("/groups", status_code=status.HTTP_201_CREATED)
def create_group(
    body: GroupIn,
    background: BackgroundTasks,
    admin: CurrentUser = Depends(require_admin),
    conn: Connection = Depends(get_conn, scope="function"),
    notifier: Notifier = Depends(get_notifier),
) -> dict:
    _ensure_users(conn, admin["establishment_id"], body.membres)
    row = conversations.create(
        conn, establishment_id=admin["establishment_id"], kind="group", nom=body.nom, members=body.membres
    )
    background.add_task(notifier.users_changed, body.membres)
    return conversations.to_group(conn, row)


@router.patch("/groups/{group_id}")
def update_group(
    group_id: str,
    body: GroupPatch,
    background: BackgroundTasks,
    admin: CurrentUser = Depends(require_admin),
    conn: Connection = Depends(get_conn, scope="function"),
    notifier: Notifier = Depends(get_notifier),
) -> dict:
    row = _group_or_404(conn, admin["establishment_id"], group_id)
    affected = set(conversations.member_ids(conn, group_id)) | set(body.membres or [])
    background.add_task(notifier.users_changed, affected)
    if body.nom:
        conversations.rename(conn, group_id, body.nom)
    if body.membres is not None:
        _ensure_users(conn, admin["establishment_id"], body.membres)
        conversations.set_members(conn, group_id, body.membres)
    return conversations.to_group(conn, conversations.get(conn, group_id) or row)


@router.delete("/groups/{group_id}", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def delete_group(
    group_id: str,
    background: BackgroundTasks,
    admin: CurrentUser = Depends(require_admin),
    conn: Connection = Depends(get_conn, scope="function"),
    notifier: Notifier = Depends(get_notifier),
) -> None:
    _group_or_404(conn, admin["establishment_id"], group_id)
    affected = conversations.member_ids(conn, group_id)
    conversations.delete(conn, group_id)
    background.add_task(notifier.users_changed, affected)


@router.get("/signalements")
def list_reports(
    statut: str | None = None,
    admin: CurrentUser = Depends(require_admin),
    conn: Connection = Depends(get_conn, scope="function"),
) -> list[dict]:
    return reports.list_for(
        conn, admin["establishment_id"], statut if statut in {"ouvert", "traite", "rejete"} else None
    )


@router.patch("/signalements/{report_id}")
def decide_report(
    report_id: int,
    body: ReportDecisionIn,
    background: BackgroundTasks,
    admin: CurrentUser = Depends(require_admin),
    conn: Connection = Depends(get_conn, scope="function"),
    storage: LocalStorage = Depends(get_storage),
    notifier: Notifier = Depends(get_notifier),
) -> dict:
    row = reports.get_in(conn, admin["establishment_id"], report_id)
    if row is None:
        raise not_found("Signalement")
    if body.supprimer_message and row["message_id"] and row["message_present"]:
        keys = attachments.storage_keys_for_message(conn, row["message_id"])
        message = messages.get(conn, row["message_id"])
        _log(conn, admin, "suppression", row, [row["message_id"]], [message["author_id"]] if message else [])
        messages.delete(conn, row["message_id"])
        for key in keys:
            storage.delete(key)
        background.add_task(notifier.message_deleted, row["conversation_id"], row["message_id"])
    reports.resolve(conn, report_id, body.statut, admin["id"])
    background.add_task(notifier.report_created, admin["establishment_id"])
    updated = reports.get_in(conn, admin["establishment_id"], report_id)
    assert updated is not None
    return reports.to_view(conn, updated)


def _log(
    conn: Connection, admin: CurrentUser, action: str, report: dict, message_ids: list[int], authors: list
) -> None:
    access_log.record(
        conn,
        establishment_id=admin["establishment_id"],
        actor=admin,
        action=action,
        report_id=report["id"],
        conversation_id=report["conversation_id"],
        message_ids=message_ids,
        subject_ids=[author for author in authors if author and author not in {admin["id"], report["reporter_id"]}],
    )


def _open_report(conn: Connection, admin: CurrentUser, report_id: int) -> dict:
    row = reports.get_in(conn, admin["establishment_id"], report_id)
    if row is None or row["status"] != "ouvert" or not row["message_id"] or not row["message_present"]:
        raise not_found("Signalement ouvert")
    return row


@router.get("/signalements/{report_id}/contexte")
def report_context(
    report_id: int,
    background: BackgroundTasks,
    admin: CurrentUser = Depends(require_admin),
    conn: Connection = Depends(get_conn, scope="function"),
    notifier: Notifier = Depends(get_notifier),
) -> list[dict]:
    row = _open_report(conn, admin, report_id)
    around = messages.window(conn, row["conversation_id"], row["message_id"], CONTEXT_SIZE)
    _log(conn, admin, "contexte", row, [m["id"] for m in around], [m["author_id"] for m in around])
    background.add_task(notifier.content_accessed, [m["author_id"] for m in around if m["author_id"]])
    return [
        {
            "id": message["id"],
            "expediteur": message["author_nom"] or "Utilisateur supprimé",
            "apercu": message_preview(message["type"], message["contenu"], message["payload"]),
            "horodatage": message["created_at"].isoformat(),
            "signale": message["id"] == row["message_id"],
        }
        for message in around
    ]


@router.get("/journal")
def access_journal(
    admin: CurrentUser = Depends(require_admin), conn: Connection = Depends(get_conn, scope="function")
) -> list[dict]:
    return access_log.list_for_establishment(conn, admin["establishment_id"])
