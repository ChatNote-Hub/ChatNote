from __future__ import annotations

from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from psycopg import Connection

from app.api.deps import CurrentUser, current_user, get_conn, get_registry, get_settings, get_throttle
from app.api.schemas import LoginIn
from app.core.config import Settings
from app.core.security import COOKIE_NAME, same_secret
from app.repositories import sessions, users
from app.services import pronote
from app.services.pronote import PronoteIdentity, PronoteLoginError, PronoteRegistry, PronoteUnavailable
from app.services.throttle import LoginThrottle

router = APIRouter(prefix="/auth", tags=["auth"])

INVALID_CREDENTIALS = "Identifiant ou mot de passe incorrect."


def _client_key(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def _upsert_pronote_user(conn: Connection, settings: Settings, identity: PronoteIdentity) -> dict:
    existing = users.get_by_login(conn, identity.login)
    is_admin = identity.login in settings.admin_logins
    if existing is None:
        return users.create(
            conn,
            nom=identity.full_name,
            role="admin" if is_admin else "eleve",
            classe=identity.classe,
            login=identity.login,
            source="pronote",
        )
    changes: dict = {}
    if identity.classe and not existing["classe"]:
        changes["classe"] = identity.classe
    if is_admin and existing["role"] != "admin":
        changes["role"] = "admin"
    return users.update(conn, existing["id"], changes) or existing


def _authenticate(
    conn: Connection, settings: Settings, body: LoginIn
) -> tuple[dict, str, PronoteIdentity | None]:
    identifiant = body.identifiant.lower()
    demo = settings.demo_account(identifiant)
    if demo is not None:
        user = users.get(conn, demo.user_id)
        if user is None or not same_secret(body.mot_de_passe, demo.mot_de_passe):
            raise PronoteLoginError(INVALID_CREDENTIALS)
        return user, "demo", None
    identity = pronote.login(settings, identifiant, body.mot_de_passe)
    return _upsert_pronote_user(conn, settings, identity), "pronote", identity


@router.post("/login")
def login(
    body: LoginIn,
    request: Request,
    response: Response,
    conn: Connection = Depends(get_conn),
    settings: Settings = Depends(get_settings),
    registry: PronoteRegistry = Depends(get_registry),
    throttle: LoginThrottle = Depends(get_throttle),
) -> dict:
    key = _client_key(request)
    if throttle.blocked(key):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Trop de tentatives, réessayez plus tard.")
    try:
        user, provider, identity = _authenticate(conn, settings, body)
    except PronoteLoginError as exc:
        throttle.fail(key)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, INVALID_CREDENTIALS) from exc
    except PronoteUnavailable as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "PRONOTE est injoignable pour le moment.") from exc
    throttle.reset(key)

    ttl = timedelta(minutes=settings.session_ttl_minutes)
    token, token_hash = sessions.create(conn, user["id"], provider, ttl)
    if identity is not None:
        registry.put(token_hash, identity)
    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=int(ttl.total_seconds()),
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        path="/",
    )
    return {"user": users.to_public(user), "provider": provider}


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    response: Response,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn),
    registry: PronoteRegistry = Depends(get_registry),
) -> Response:
    sessions.delete(conn, user["token_hash"])
    registry.drop(user["token_hash"])
    response.status_code = status.HTTP_204_NO_CONTENT
    response.delete_cookie(COOKIE_NAME, path="/")
    return response


@router.get("/me")
def me(user: CurrentUser = Depends(current_user)) -> dict:
    return {"user": users.to_public(user), "provider": user["provider"]}
