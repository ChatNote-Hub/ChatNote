from __future__ import annotations

from urllib.parse import urlparse

from fastapi import APIRouter, Depends, HTTPException, status
from psycopg import Connection

from app.api.deps import CurrentUser, current_user, get_conn, get_settings
from app.api.schemas import NotificationPrefsIn, PushSubscriptionIn, PushUnsubscribeIn
from app.core import notification_prefs
from app.core.config import Settings
from app.repositories import push_subscriptions, users

router = APIRouter(prefix="/notifications", tags=["notifications"])

ALLOWED_HOST_SUFFIXES = (
    ".googleapis.com",
    ".mozilla.com",
    ".mozaws.net",
    ".windows.com",
    ".push.apple.com",
)


def _check_endpoint(endpoint: str) -> None:
    parsed = urlparse(endpoint)
    host = parsed.hostname or ""
    if parsed.scheme != "https" or not host.endswith(ALLOWED_HOST_SUFFIXES):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Service de notification inconnu.")


@router.get("")
def status_(user: CurrentUser = Depends(current_user), conn: Connection = Depends(get_conn, scope="function")) -> dict:
    return {"appareils": push_subscriptions.count_for(conn, user["id"])}


@router.post("", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def subscribe(
    body: PushSubscriptionIn,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    settings: Settings = Depends(get_settings),
) -> None:
    if not settings.push_enabled:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Les notifications ne sont pas configurées.")
    _check_endpoint(body.endpoint)
    push_subscriptions.save(conn, user["id"], body.endpoint, body.keys.p256dh, body.keys.auth)


@router.post("/desabonnement", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def unsubscribe(
    body: PushUnsubscribeIn,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
) -> None:
    push_subscriptions.delete(conn, body.endpoint, user["id"])


def _prefs_view(user: CurrentUser, stored: dict | None) -> dict:
    return {
        "pronote": user["provider"] == "pronote" and user["role"] in {"eleve", "parent"},
        "preferences": notification_prefs.resolve(stored),
    }


@router.get("/preferences")
def preferences(user: CurrentUser = Depends(current_user)) -> dict:
    return _prefs_view(user, user["notif_prefs"])


@router.put("/preferences")
def update_preferences(
    body: NotificationPrefsIn,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
) -> dict:
    merged = notification_prefs.merge(user["notif_prefs"], body.model_dump(exclude_none=True))
    users.set_notification_prefs(conn, user["id"], merged)
    return _prefs_view(user, merged)
