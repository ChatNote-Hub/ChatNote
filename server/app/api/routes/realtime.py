from __future__ import annotations

import asyncio
import contextlib
from typing import Any
from urllib.parse import urlparse

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from fastapi.concurrency import run_in_threadpool

from app.core.database import Database
from app.core.security import COOKIE_NAME
from app.realtime.hub import EventHub, Subscription
from app.repositories import conversations, sessions

router = APIRouter(tags=["realtime"])

UNAUTHORIZED = 4401
FORBIDDEN_ORIGIN = 4403
MAX_CONVERSATION_ID = 120


def _session_user(database: Database, token: str | None) -> dict[str, Any] | None:
    if not token:
        return None
    with database.connection() as conn:
        return sessions.get(conn, token)


def _typing_targets(database: Database, conversation_id: str, user_id: str) -> list[str]:
    with database.connection() as conn:
        if not conversations.is_member(conn, conversation_id, user_id):
            return []
        return [member for member in conversations.member_ids(conn, conversation_id) if member != user_id]


def _same_origin(websocket: WebSocket) -> bool:
    origin = websocket.headers.get("origin")
    if not origin:
        return True
    return urlparse(origin).netloc == websocket.headers.get("host")


async def _forward(websocket: WebSocket, subscription: Subscription) -> None:
    while True:
        event = await subscription.queue.get()
        await websocket.send_json(event)


async def _handle(websocket: WebSocket, hub: EventHub, database: Database, user: dict, data: Any) -> None:
    if not isinstance(data, dict):
        return
    if data.get("type") == "ping":
        await websocket.send_json({"type": "pong"})
        return
    conversation_id = data.get("conversationId")
    if data.get("type") != "typing" or not isinstance(conversation_id, str):
        return
    if len(conversation_id) > MAX_CONVERSATION_ID:
        return
    targets = await run_in_threadpool(_typing_targets, database, conversation_id, user["id"])
    hub.publish(
        targets,
        {"type": "typing", "conversationId": conversation_id, "user": {"id": user["id"], "nom": user["nom"]}},
    )


@router.websocket("/ws")
async def events(websocket: WebSocket) -> None:
    database: Database = websocket.app.state.db
    hub: EventHub = websocket.app.state.hub
    if not _same_origin(websocket):
        await websocket.close(code=FORBIDDEN_ORIGIN)
        return
    user = await run_in_threadpool(_session_user, database, websocket.cookies.get(COOKIE_NAME))
    if user is None:
        await websocket.close(code=UNAUTHORIZED)
        return

    await websocket.accept()
    subscription = hub.subscribe(user["id"])
    sender = asyncio.create_task(_forward(websocket, subscription))
    await websocket.send_json({"type": "ready"})
    try:
        while True:
            data = await websocket.receive_json()
            await _handle(websocket, hub, database, user, data)
    except (WebSocketDisconnect, ValueError, RuntimeError):
        pass
    finally:
        hub.unsubscribe(subscription)
        sender.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await sender
