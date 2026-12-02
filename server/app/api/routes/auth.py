from __future__ import annotations

from datetime import timedelta

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response, status
from psycopg import Connection

from app.api.deps import (
    CurrentUser,
    current_user,
    get_conn,
    get_notifier,
    get_pronote_sessions,
    get_settings,
    get_throttle,
)
from app.api.schemas import LoginIn
from app.core import roles
from app.core.config import DEMO_ESTABLISHMENT_ID, Settings
from app.core.security import COOKIE_NAME, same_secret
from app.core.text import display_name
from app.realtime.notifier import Notifier
from app.repositories import class_groups, establishments, families, sessions, users
from app.services import pronote
from app.services.pronote import (
    NotPronote,
    PronoteIdentity,
    PronoteLoginError,
    PronoteUnavailable,
)
from app.services.pronote_sessions import PronoteSessions
from app.services.throttle import LoginThrottle

router = APIRouter(prefix="/auth", tags=["auth"])

INVALID_CREDENTIALS = "Identifiant ou mot de passe incorrect."
INVALID_QRCODE = "QR code expiré ou code PIN incorrect."
PRONOTE_DOWN = "PRONOTE est injoignable pour le moment."


def _client_key(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def _session_payload(conn: Connection, user: dict, provider: str) -> dict:
    establishment = establishments.get(conn, user["establishment_id"])
    children = families.children_of(conn, user["id"]) if user["role"] == "parent" else []
    return {
        "user": users.to_public(user),
        "etablissement": establishments.to_public(establishment) if establishment else None,
        "provider": provider,
        "fonctionnalites": list(roles.features(user["role"])),
        "enfants": [families.to_view(child) for child in children],
    }


def _link_children(conn: Connection, parent: dict, identity: PronoteIdentity) -> None:
    for child in identity.children:
        nom = display_name(child.full_name) or child.full_name
        student = users.find_student(conn, parent["establishment_id"], nom, child.class_name)
        if student is None:
            student = users.create(
                conn,
                establishment_id=parent["establishment_id"],
                nom=nom,
                role="eleve",
                classe=child.class_name,
                source="pronote",
            )
        families.link(conn, parent["id"], student["id"], child.resource.id)


def _upsert_pronote_user(conn: Connection, settings: Settings, identity: PronoteIdentity) -> dict:
    establishment_id = establishments.id_for_url(identity.pronote_url)
    establishments.upsert(
        conn,
        establishment_id=establishment_id,
        nom=identity.establishment_name,
        ville=None,
        pronote_url=identity.pronote_url,
    )
    is_admin = settings.is_admin(establishment_id, identity.login)
    account = identity.login if identity.role == "eleve" else f"{identity.login}@{identity.role}"
    existing = users.get_by_login(conn, establishment_id, account)
    if existing is None:
        user = users.create(
            conn,
            establishment_id=establishment_id,
            nom=identity.full_name,
            role="admin" if is_admin else identity.role,
            classe=identity.classe if identity.role == "eleve" else None,
            login=account,
            source="pronote",
        )
    else:
        changes: dict = {}
        if identity.full_name and identity.full_name != existing["nom"]:
            changes["nom"] = identity.full_name
        if identity.role == "eleve" and identity.classe and identity.classe != existing["classe"]:
            changes["classe"] = identity.classe
        role = "admin" if is_admin or existing["role"] == "admin" else identity.role
        if role != existing["role"]:
            changes["role"] = role
        user = users.update(conn, existing["id"], changes) or existing
    if user["role"] == "parent":
        _link_children(conn, user, identity)
    return user


def _demo_user(conn: Connection, settings: Settings, body: LoginIn) -> dict:
    account = settings.demo_account((body.identifiant or "").lower())
    if account is None or not same_secret(body.mot_de_passe or "", account.mot_de_passe):
        raise PronoteLoginError(INVALID_CREDENTIALS)
    user = users.get_in(conn, DEMO_ESTABLISHMENT_ID, account.user_id)
    if user is None:
        raise PronoteLoginError(INVALID_CREDENTIALS)
    return user


def _pronote_identity(body: LoginIn) -> PronoteIdentity:
    if body.mode == "qrcode":
        return pronote.login_qrcode(body.qr or "", body.pin or "")
    if body.mode == "ent":
        return pronote.login_ent(body.url or "", body.identifiant or "", body.mot_de_passe or "", body.espace)
    return pronote.login_credentials(body.url or "", body.identifiant or "", body.mot_de_passe or "", body.espace)


@router.post("/login")
def login(
    body: LoginIn,
    request: Request,
    response: Response,
    background: BackgroundTasks,
    conn: Connection = Depends(get_conn, scope="function"),
    settings: Settings = Depends(get_settings),
    pronote_sessions: PronoteSessions = Depends(get_pronote_sessions),
    throttle: LoginThrottle = Depends(get_throttle),
    notifier: Notifier = Depends(get_notifier),
) -> dict:
    key = _client_key(request)
    if throttle.blocked(key):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Trop de tentatives, réessayez plus tard.")

    identity: PronoteIdentity | None = None
    try:
        if body.mode == "demo":
            if not settings.demo_enabled:
                raise PronoteLoginError(INVALID_CREDENTIALS)
            user = _demo_user(conn, settings, body)
        else:
            identity = _pronote_identity(body)
            user = _upsert_pronote_user(conn, settings, identity)
    except PronoteLoginError as exc:
        throttle.fail(key)
        message = INVALID_QRCODE if body.mode == "qrcode" else INVALID_CREDENTIALS
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, message) from exc
    except NotPronote as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, str(exc)) from exc
    except PronoteUnavailable as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, PRONOTE_DOWN) from exc
    throttle.reset(key)

    provider = "pronote" if body.mode == "identifiants" else body.mode
    ttl = timedelta(minutes=settings.session_ttl_minutes)
    token, token_hash = sessions.create(conn, user["id"], provider, ttl)
    if identity is not None:
        pronote_sessions.remember(conn, user["id"], token_hash, identity)
        if settings.auto_class_groups and user["role"] == "eleve":
            affected = class_groups.sync(conn, user["establishment_id"], user["id"], identity.classe)
            if affected:
                background.add_task(notifier.users_changed, affected)
    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=int(ttl.total_seconds()),
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure or request.url.scheme == "https",
        path="/",
    )
    return _session_payload(conn, user, provider)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    response: Response,
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
    pronote_sessions: PronoteSessions = Depends(get_pronote_sessions),
) -> Response:
    sessions.delete(conn, user["token_hash"])
    pronote_sessions.forget(conn, user["id"], user["token_hash"])
    response.status_code = status.HTTP_204_NO_CONTENT
    response.delete_cookie(COOKIE_NAME, path="/")
    return response


@router.get("/me")
def me(user: CurrentUser = Depends(current_user), conn: Connection = Depends(get_conn, scope="function")) -> dict:
    return _session_payload(conn, user, user["provider"])
