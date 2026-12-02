from __future__ import annotations

from collections.abc import Iterator
from typing import Any

from fastapi import Cookie, Depends, HTTPException, Request, status
from psycopg import Connection

from app.core import roles
from app.core.config import Settings
from app.core.security import COOKIE_NAME
from app.realtime.hub import EventHub
from app.realtime.notifier import Notifier
from app.repositories import sessions
from app.services.pronote_sessions import PronoteSessions
from app.services.storage import LocalStorage
from app.services.throttle import LoginThrottle

CurrentUser = dict[str, Any]


def get_settings(request: Request) -> Settings:
    return request.app.state.settings


def get_pronote_sessions(request: Request) -> PronoteSessions:
    return request.app.state.pronote


def get_hub(request: Request) -> EventHub:
    return request.app.state.hub


def get_notifier(request: Request) -> Notifier:
    return request.app.state.notifier


def get_storage(request: Request) -> LocalStorage:
    return request.app.state.storage


def get_throttle(request: Request) -> LoginThrottle:
    return request.app.state.throttle


def get_conn(request: Request) -> Iterator[Connection]:
    with request.app.state.db.connection() as conn:
        yield conn


def current_user(
    conn: Connection = Depends(get_conn, scope="function"),
    token: str | None = Cookie(default=None, alias=COOKIE_NAME),
) -> CurrentUser:
    session = sessions.get(conn, token) if token else None
    if session is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session expirée, veuillez vous reconnecter.")
    return session


def require_admin(user: CurrentUser = Depends(current_user)) -> CurrentUser:
    if user["role"] != "admin":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Accès réservé à l'administration.")
    return user


def require_feature(feature: str):
    def dependency(user: CurrentUser = Depends(current_user)) -> CurrentUser:
        if not roles.can(user["role"], feature):
            raise HTTPException(
                status.HTTP_403_FORBIDDEN, "Cette fonctionnalité n'est pas disponible pour votre profil."
            )
        return user

    return dependency


def not_found(what: str) -> HTTPException:
    return HTTPException(status.HTTP_404_NOT_FOUND, f"{what} introuvable.")
