from __future__ import annotations

import logging
from collections.abc import Iterable
from typing import Any

from app.core.database import Database
from app.core.previews import message_preview
from app.realtime.hub import EventHub
from app.repositories import blocks, conversations, mentions, messages, push_subscriptions, users
from app.services.push import PushGone, PushSender

logger = logging.getLogger(__name__)

BODY_LIMIT = 140


def _grade_text(grade: dict) -> str:
    value = grade["note"]["valeur"]
    if value is None:
        return grade["note"]["statut"] or "Non noté"
    shown = f"{value:g}".replace(".", ",")
    out_of = f"{grade['sur']:g}".replace(".", ",")
    return f"{shown}/{out_of}"


def grade_payload(grades: list[dict], child_name: str | None = None) -> dict[str, Any]:
    who = f"{_first_name(child_name)} · " if child_name else ""
    if len(grades) == 1:
        grade = grades[0]
        body = _grade_text(grade) + (f" · {grade['commentaire']}" if grade.get("commentaire") else "")
        title = f"{who}Nouvelle note en {grade['matiere']}"
    else:
        title = f"{who}{len(grades)} nouvelles notes"
        body = ", ".join(f"{grade['matiere']} {_grade_text(grade)}" for grade in grades[:4])
    return {"title": title, "body": _shorten(body), "url": "/notes", "tag": "notes"}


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

    def grades_published(self, user_id: str, grades: list[dict], child_name: str | None = None) -> int:
        self.hub.publish([user_id], {"type": "notes"})
        if self.push is None or not grades:
            return 0
        payload = grade_payload(grades, child_name)
        with self.database.connection() as conn:
            return self._deliver(conn, push_subscriptions.for_users(conn, [user_id]), lambda _: payload)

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
            payloads = self._payloads(conn, conversation_id, message, {row["user_id"] for row in subscriptions})
            self._deliver(conn, subscriptions, payloads.get)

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
