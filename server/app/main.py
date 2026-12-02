from __future__ import annotations

import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import timedelta

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

from app.api.routes import (
    admin,
    announcements,
    auth,
    conversations,
    directory,
    establishments,
    grades,
    homework,
    media,
    meta,
    notifications,
    realtime,
    safety,
    school_life,
    search,
    timetable,
)
from app.core.config import Settings, load_settings
from app.core.crypto import TokenCipher
from app.core.database import Database
from app.db.seed import seed_demo, sync_demo_establishment, sync_demo_people
from app.realtime.hub import EventHub
from app.realtime.notifier import Notifier
from app.repositories import attachments
from app.services.pronote import PronoteRegistry
from app.services.pronote_sessions import PronoteSessions
from app.services.pronote_watch import PronoteWatcher
from app.services.push import PushSender, VapidKeys
from app.services.storage import LocalStorage
from app.services.throttle import LoginThrottle

ROUTERS = (
    meta.router,
    establishments.router,
    auth.router,
    directory.router,
    conversations.router,
    media.router,
    homework.router,
    grades.router,
    school_life.router,
    notifications.router,
    realtime.router,
    timetable.router,
    search.router,
    safety.router,
    announcements.router,
    admin.router,
)


def _sweep_media(database: Database, storage: LocalStorage) -> None:
    with database.connection() as conn:
        storage.sweep(attachments.all_storage_keys(conn))


async def _watch_pronote(watcher: PronoteWatcher, interval_seconds: int) -> None:
    while True:
        await asyncio.sleep(interval_seconds)
        try:
            await asyncio.to_thread(watcher.run_once)
        except Exception:
            logging.getLogger(__name__).exception("PRONOTE watch failed")


def _prepare_database(database: Database, settings: Settings) -> None:
    database.open()
    database.migrate()
    if not settings.demo_enabled:
        return
    empty = database.is_empty()
    with database.connection() as conn:
        if empty:
            seed_demo(conn, settings)
        else:
            sync_demo_establishment(conn, settings)
            sync_demo_people(conn)


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or load_settings()
    database = Database(settings.database_url)
    storage = LocalStorage(settings.media_dir)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        _prepare_database(database, settings)
        _sweep_media(database, storage)
        watch = None
        if app.state.notifier.push_enabled and settings.pronote_watch_minutes > 0:
            watcher = PronoteWatcher(database, app.state.pronote, app.state.notifier)
            watch = asyncio.create_task(_watch_pronote(watcher, settings.pronote_watch_minutes * 60))
        yield
        if watch is not None:
            watch.cancel()
        database.close()

    app = FastAPI(title="ChatNote API", version="0.1.0", lifespan=lifespan)
    app.state.settings = settings
    app.state.db = database
    app.state.storage = storage
    app.state.hub = EventHub()
    push = (
        PushSender(VapidKeys(settings.vapid_public_key, settings.vapid_private_key, settings.vapid_subject))
        if settings.push_enabled and settings.vapid_public_key and settings.vapid_private_key
        else None
    )
    app.state.notifier = Notifier(database, app.state.hub, push)
    cipher = TokenCipher(settings.secret_key) if settings.secret_key else None
    app.state.pronote = PronoteSessions(PronoteRegistry(timedelta(minutes=settings.session_ttl_minutes)), cipher)
    app.state.throttle = LoginThrottle(settings.login_attempts, settings.login_window_seconds)

    app.add_middleware(ProxyHeadersMiddleware, trusted_hosts="*")
    if settings.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=list(settings.cors_origins),
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )

    api = APIRouter(prefix="/api")
    for router in ROUTERS:
        api.include_router(router)
    app.include_router(api)
    return app
