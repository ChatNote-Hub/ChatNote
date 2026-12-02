from __future__ import annotations

import logging
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

import upnote
from psycopg import Connection

from app.core import notification_prefs
from app.core.database import Database
from app.realtime.notifier import Notifier
from app.repositories import establishments, families, pronote_seen, sessions
from app.services import pronote, pronote_alerts
from app.services.pronote import PronoteIdentity
from app.services.pronote_sessions import PronoteSessions

logger = logging.getLogger(__name__)

PARIS = ZoneInfo("Europe/Paris")
REMINDER_HOUR = 18
HOMEWORK_DAYS = 14
LESSON_DAYS = 7
BASELINE = "*"

WATCHED_SQL = """
SELECT DISTINCT u.* FROM users u
JOIN push_subscriptions p ON p.user_id = u.id
WHERE u.role IN ('eleve', 'parent') AND u.source = 'pronote'
"""


@dataclass
class Target:
    identity: PronoteIdentity
    member: upnote.Resource | None
    student_key: str
    child_name: str | None
    today: date
    now: datetime


Items = dict[str, dict[str, Any]]


def _grades(target: Target) -> Items:
    view = pronote.grades(target.identity, None, target.member)
    return {grade["id"]: grade for grade in view["notes"]}


def _homework(target: Target) -> Items:
    end = target.today + timedelta(days=HOMEWORK_DAYS)
    return {item["id"]: item for item in pronote.homework(target.identity, target.today, end, target.member)}


def _lessons(target: Target) -> Items:
    days = pronote.timetable(target.identity, target.today, LESSON_DAYS, target.member)
    upcoming = target.now.replace(tzinfo=None).isoformat()
    return {
        f"{slot['debut']}|{slot['matiere']}|{slot['statut'] or ''}|{slot['annule']}": slot
        for day in days
        for slot in day["cours"]
        if slot["type"] == "cours" and (slot["annule"] or slot["statut"]) and slot["debut"] > upcoming
    }


def _events(target: Target) -> Items:
    view = pronote.school_life(target.identity, None, target.member)
    return {f"{event['type']}:{event['id']}": event for event in view["evenements"]}


@dataclass(frozen=True)
class Alert:
    fetch: Callable[[Target], Items]
    payload: Callable[[list[dict], str | None], dict[str, Any]]
    event: str


ALERTS = {
    "notes": Alert(_grades, pronote_alerts.grades, "notes"),
    "devoirs": Alert(_homework, pronote_alerts.homework, "devoirs"),
    "cours": Alert(_lessons, pronote_alerts.lessons, "emploi_du_temps"),
    "vie_scolaire": Alert(_events, pronote_alerts.school_life, "vie_scolaire"),
}


class PronoteWatcher:
    def __init__(self, database: Database, pronote_sessions: PronoteSessions, notifier: Notifier):
        self.database = database
        self.pronote_sessions = pronote_sessions
        self.notifier = notifier

    def run_once(self, now: datetime | None = None) -> int:
        now = (now or datetime.now(PARIS)).astimezone(PARIS)
        with self.database.connection() as conn:
            watched = conn.execute(WATCHED_SQL).fetchall()
        sent = 0
        for user in watched:
            try:
                sent += self._check(user, now)
            except Exception:
                logger.exception("PRONOTE check failed for %s", user["id"])
        return sent

    def _identity(self, conn: Connection, user: dict) -> PronoteIdentity | None:
        for token_hash in sessions.active_hashes(conn, user["id"]):
            found = self.pronote_sessions.registry.get(token_hash)
            if found is not None:
                return found
        establishment = establishments.get(conn, user["establishment_id"])
        name = establishment["nom"] if establishment else ""
        return self.pronote_sessions.identity_for(conn, user["id"], f"watch:{user['id']}", name)

    def _targets(self, conn: Connection, user: dict) -> list[tuple[str, str | None, str | None]]:
        if user["role"] == "eleve":
            return [(user["id"], None, None)]
        return [
            (child["id"], child["pronote_ref"], child["nom"])
            for child in families.children_of(conn, user["id"])
            if child["pronote_ref"]
        ]

    def _check(self, user: dict, now: datetime) -> int:
        prefs = notification_prefs.resolve(user["notif_prefs"])
        if not any(prefs.values()):
            return 0
        sent = 0
        with self.database.connection() as conn:
            identity = self._identity(conn, user)
            if identity is None:
                return 0
            for student_key, ref, child_name in self._targets(conn, user):
                member = pronote.child_resource(identity, ref) if ref else None
                target = Target(identity, member, student_key, child_name, now.date(), now)
                for kind, alert in ALERTS.items():
                    if prefs[kind]:
                        sent += self._alert(conn, user["id"], target, kind, alert)
                if prefs["rappel"] and now.hour >= REMINDER_HOUR:
                    sent += self._reminder(conn, user["id"], target)
        return sent

    def _alert(self, conn: Connection, user_id: str, target: Target, kind: str, alert: Alert) -> int:
        try:
            items = alert.fetch(target)
        except pronote.PronoteUnavailable:
            logger.warning("PRONOTE %s unavailable for %s", kind, user_id)
            return 0
        had_baseline = pronote_seen.has_baseline(conn, user_id, target.student_key, kind)
        seen = pronote_seen.remember(conn, user_id, target.student_key, kind, [BASELINE, *items])
        fresh = [key for key in seen if key != BASELINE]
        conn.commit()
        if not had_baseline or not fresh:
            return 0
        payload = alert.payload([items[key] for key in fresh], target.child_name)
        return self.notifier.pronote_alert(user_id, alert.event, payload)

    def _reminder(self, conn: Connection, user_id: str, target: Target) -> int:
        tomorrow = target.today + timedelta(days=1)
        try:
            due = pronote.homework(target.identity, tomorrow, tomorrow, target.member)
        except pronote.PronoteUnavailable:
            return 0
        pending = [item for item in due if not item["fait"] and item["pourLe"] == tomorrow.isoformat()]
        if not pending:
            return 0
        if not pronote_seen.remember(conn, user_id, target.student_key, "rappel", [tomorrow.isoformat()]):
            return 0
        conn.commit()
        return self.notifier.pronote_alert(user_id, "devoirs", pronote_alerts.reminder(pending, target.child_name))
