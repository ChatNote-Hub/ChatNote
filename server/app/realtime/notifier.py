from __future__ import annotations

import logging
from collections.abc import Iterable
from typing import Any

from app.core.database import Database
from app.core.previews import message_preview
from app.realtime.hub import EventHub
from app.repositories import conversations, mentions, messages, push_subscriptions, users
from app.services.push import PushGone, PushSender

logger = logging.getLogger(__name__)

BODY_LIMIT = 140


def _first_name(name: str) -> str:
    return name.split(" ")[0] if " " in name else name


def _shorten(text: str) -> str:
    text = " ".join(text.split())
    return text if len(text) <= BODY_LIMIT else text[: BODY_LIMIT - 1] + "…"


class Notifier:
    def __init__(self, database: Database, hub: EventHub, push: PushSender | None):
        self.database = database
        self.hub = hub
        self.push = push

    @property
    def push_enabled(self) -> bool:
        return self.push is not None

    def users_changed(self, user_ids: Iterable[str]) -> None:
        self.hub.publish(user_ids, {"type": "conversations"})

    def conversation_changed(self, conversation_id: str, extra_user_ids: Iterable[str] = ()) -> None:
        with self.database.connection() as conn:
            members = conversations.member_ids(conn, conversation_id)
        self.hub.publish([*members, *extra_user_ids], {"type": "conversations", "conversationId": conversation_id})

    def read_changed(self, user_id: str, conversation_id: str) -> None:
        self.hub.publish([user_id], {"type": "read", "conversationId": conversation_id})
        with self.database.connection() as conn:
            members = conversations.member_ids(conn, conversation_id)
            last_read = conversations.last_read_id(conn, conversation_id, user_id)
        receipt = {"type": "receipt", "conversationId": conversation_id, "userId": user_id, "dernierLu": last_read}
        self.hub.publish([member for member in members if member != user_id], receipt)

    def message_updated(self, conversation_id: str, message_id: int) -> None:
        with self.database.connection() as conn:
            members = conversations.member_ids(conn, conversation_id)
        event = {"type": "message_updated", "conversationId": conversation_id, "messageId": message_id}
        self.hub.publish(members, event)

    def poll_changed(self, conversation_id: str, message_id: int) -> None:
        with self.database.connection() as conn:
            members = conversations.member_ids(conn, conversation_id)
        self.hub.publish(members, {"type": "poll", "conversationId": conversation_id, "messageId": message_id})

    def message_deleted(self, conversation_id: str, message_id: int) -> None:
        with self.database.connection() as conn:
            members = conversations.member_ids(conn, conversation_id)
        event = {"type": "message_deleted", "conversationId": conversation_id, "messageId": message_id}
        self.hub.publish(members, event)

    def message_created(self, conversation_id: str, message_id: int) -> None:
        with self.database.connection() as conn:
            members = conversations.member_ids(conn, conversation_id)
            event = {"type": "message", "conversationId": conversation_id, "messageId": message_id}
            self.hub.publish(members, event)
            if self.push is None:
                return
            message = messages.get(conn, message_id)
            if message is None:
                return
            online = self.hub.online(members)
            muted = conversations.muted_ids(conn, conversation_id) - set(mentions.user_ids(conn, message_id))
            offline = [m for m in members if m != message["author_id"] and m not in online and m not in muted]
            subscriptions = push_subscriptions.for_users(conn, offline)
            if not subscriptions:
                return
            payloads = self._payloads(conn, conversation_id, message, {row["user_id"] for row in subscriptions})
            gone: list[str] = []
            for subscription in subscriptions:
                payload = payloads.get(subscription["user_id"])
                if payload is None:
                    continue
                try:
                    if self.push.send(subscription, payload):
                        push_subscriptions.touch(conn, subscription["endpoint"])
                except PushGone:
                    gone.append(subscription["endpoint"])
                except Exception:
                    logger.exception("Push delivery failed")
            for endpoint in gone:
                push_subscriptions.delete(conn, endpoint)

    def _payloads(
        self, conn: Any, conversation_id: str, message: dict, recipients: set[str]
    ) -> dict[str, dict[str, Any]]:
        conversation = conversations.get(conn, conversation_id)
        author = users.get(conn, message["author_id"]) if message["author_id"] else None
        if conversation is None or author is None:
            return {}
        mentioned = mentions.user_ids(conn, message["id"])
        preview = _shorten(message_preview(message["type"], message["contenu"], message["payload"]))
        payloads = {}
        for user_id in recipients:
            if conversation["kind"] == "group":
                title = conversation["nom"] or "Groupe"
                body = f"{_first_name(author['nom'])} : {preview}"
            else:
                title = author["nom"]
                body = preview
            if user_id in mentioned:
                where = f" · {conversation['nom']}" if conversation["nom"] else ""
                title = f"{author['nom']} t'a mentionné·e{where}"
                body = preview
            payloads[user_id] = {
                "title": title,
                "body": body,
                "url": f"/messagerie/{conversation_id}",
                "tag": conversation_id,
                "conversationId": conversation_id,
                "badge": conversations.unread_total(conn, user_id),
            }
        return payloads
