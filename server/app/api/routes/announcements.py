from __future__ import annotations

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from psycopg import Connection

from app.api.deps import CurrentUser, get_conn, get_notifier, require_feature
from app.api.schemas import AnnouncementIn
from app.realtime.notifier import Notifier
from app.repositories import announcements, conversations, messages

router = APIRouter(prefix="/annonces", tags=["announcements"])

can_announce = require_feature("annonces")


def _targets(conn: Connection, user: CurrentUser) -> list[dict]:
    groups = conversations.list_groups(conn, user["establishment_id"])
    if user["role"] == "admin":
        return groups
    return [group for group in groups if user["id"] in group["membres"]]


@router.get("/cibles")
def targets(user: CurrentUser = Depends(can_announce), conn: Connection = Depends(get_conn, scope="function")) -> list:
    return [
        {"id": group["id"], "nom": group["nom"], "membres": len(group["membres"]), "classe": group.get("classe")}
        for group in _targets(conn, user)
    ]


@router.get("")
def history(user: CurrentUser = Depends(can_announce), conn: Connection = Depends(get_conn, scope="function")) -> list:
    author = None if user["role"] == "admin" else user["id"]
    return announcements.list_for(conn, user["establishment_id"], author)


@router.post("", status_code=status.HTTP_201_CREATED)
def publish(
    body: AnnouncementIn,
    background: BackgroundTasks,
    user: CurrentUser = Depends(can_announce),
    conn: Connection = Depends(get_conn, scope="function"),
    notifier: Notifier = Depends(get_notifier),
) -> dict:
    allowed = {group["id"]: group for group in _targets(conn, user)}
    wanted = list(dict.fromkeys(body.groupes))
    if any(group_id not in allowed for group_id in wanted):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Vous ne pouvez pas publier dans un de ces groupes.")
    announcement = announcements.create(conn, user["establishment_id"], user["id"], body.titre, body.contenu)
    for group_id in wanted:
        message = messages.add(
            conn,
            group_id,
            user["id"],
            body.contenu,
            kind="annonce",
            payload={"titre": body.titre, "annonceId": announcement["id"]},
        )
        announcements.attach(conn, announcement["id"], group_id, message["id"])
        background.add_task(notifier.message_created, group_id, message["id"])
    listed = announcements.list_for(conn, user["establishment_id"], user["id"], limit=1)
    return listed[0]
