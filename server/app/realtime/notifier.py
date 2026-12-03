from __future__ import annotations

import json
import logging
from collections.abc import Iterable
from typing import Any

from app.core import notification_prefs
from app.core.database import Database
from app.core.e2ee import ENCRYPTED
from app.core.previews import message_preview
from app.core.text import first_name, shorten
from app.realtime.hub import EventHub
from app.repositories import blocks, conversations, mentions, messages, push_subscriptions, users
from app.services.push import PushGone, PushSender

logger = logging.getLogger(__name__)

PUSH_ENVELOPE_LIMIT = 3000


def _envelope(message: dict) -> dict[str, Any]:
    if message["type"] != ENCRYPTED or not message["payload"]:
        return {}
    envelope = {key: message["payload"][key] for key in ("v", "iv", "donnees", "cles")}
    if len(json.dumps(envelope)) > PUSH_ENVELOPE_LIMIT:
        return {}
    return {"chiffre": envelope, "auteurId": message["author_id"]}


def _prefs(conn: Any, user_ids: list[str]) -> dict[str, dict]:
    rows = conn.execute("SELECT id, notif_prefs FROM users WHERE id = ANY(%s)", (user_ids,)).fetchall()
    return {row["id"]: row["notif_prefs"] for row in rows}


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

    def _deliver(self, conn: Any, subscriptions: list[dict], payload_for: Any) -> int:
        assert self.push is not None
        sent = 0
        gone: list[str] = []
        for subscription in subscriptions:
            payload = payload_for(subscription["user_id"])
            if payload is None:
                continue
            try:
                if self.push.send(subscription, payload):
                    push_subscriptions.touch(conn, subscription["endpoint"])
                    sent += 1
            except PushGone:
                gone.append(subscription["endpoint"])
            except Exception:
                logger.exception("Push delivery failed")
        for endpoint in gone:
            push_subscriptions.delete(conn, endpoint)
        return sent

    def report_created(self, establishment_id: str) -> None:
        with self.database.connection() as conn:
            admins = [
                row["id"]
                for row in conn.execute(
                    "SELECT id FROM users WHERE establishment_id = %s AND role = 'admin'", (establishment_id,)
                ).fetchall()
            ]
        self.hub.publish(admins, {"type": "reports"})

    def pronote_alert(self, user_id: str, event_type: str, payload: dict[str, Any]) -> int:
        alert = {"titre": payload["title"], "texte": payload["body"], "url": payload["url"]}
        self.hub.publish([user_id], {"type": event_type, "alerte": alert})
        if self.push is None or self.hub.online([user_id]):
            return 0
        with self.database.connection() as conn:
            prefs = _prefs(conn, [user_id])
            shown = notification_prefs.shown(payload, prefs.get(user_id))
            return self._deliver(conn, push_subscriptions.for_users(conn, [user_id]), lambda _: shown)

    def keys_changed(self, user_id: str, contact_ids: Iterable[str]) -> None:
        self.hub.publish([*contact_ids, user_id], {"type": "cles", "userId": user_id})

    def content_accessed(self, user_ids: Iterable[str]) -> None:
        self.hub.publish(user_ids, {"type": "confidentialite"})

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
            if message["author_id"]:
                muted |= blocks.blockers_of(conn, message["author_id"], members)
            offline = [m for m in members if m != message["author_id"] and m not in online and m not in muted]
            subscriptions = push_subscriptions.for_users(conn, offline)
            if not subscriptions:
                return
            recipients = {row["user_id"] for row in subscriptions}
            payloads = self._payloads(conn, conversation_id, message, recipients)
            prefs = _prefs(conn, list(recipients))
            hidden = {
                user_id: {key: value for key, value in payload.items() if key != "chiffre"}
                | notification_prefs.HIDDEN_PREVIEW
                for user_id, payload in payloads.items()
                if not notification_prefs.resolve(prefs.get(user_id))["apercu"]
            }
            self._deliver(conn, subscriptions, {**payloads, **hidden}.get)

    def _payloads(
        self, conn: Any, conversation_id: str, message: dict, recipients: set[str]
    ) -> dict[str, dict[str, Any]]:
        conversation = conversations.get(conn, conversation_id)
        author = users.get(conn, message["author_id"]) if message["author_id"] else None
        if conversation is None or author is None:
            return {}
        mentioned = mentions.user_ids(conn, message["id"])
        preview = shorten(message_preview(message["type"], message["contenu"], message["payload"]))
        payloads = {}
        for user_id in recipients:
            if conversation["kind"] == "group":
                title = conversation["nom"] or "Groupe"
                body = f"{first_name(author['nom'])} : {preview}"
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
                **_envelope(message),
            }
        return payloads
