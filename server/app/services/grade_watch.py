from __future__ import annotations

import logging

from psycopg import Connection

from app.core.database import Database
from app.realtime.notifier import Notifier
from app.repositories import establishments, families, grades_seen, sessions
from app.services import pronote
from app.services.pronote import PronoteIdentity
from app.services.pronote_sessions import PronoteSessions

logger = logging.getLogger(__name__)

WATCHED_SQL = """
SELECT DISTINCT u.* FROM users u
JOIN push_subscriptions p ON p.user_id = u.id
WHERE u.role IN ('eleve', 'parent') AND u.source = 'pronote'
"""


class GradeWatcher:
    def __init__(self, database: Database, pronote_sessions: PronoteSessions, notifier: Notifier):
        self.database = database
        self.pronote_sessions = pronote_sessions
        self.notifier = notifier

    def run_once(self) -> int:
        with self.database.connection() as conn:
            watched = conn.execute(WATCHED_SQL).fetchall()
        sent = 0
        for user in watched:
            try:
                sent += self._check(user)
            except Exception:
                logger.exception("Grade check failed for %s", user["id"])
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

    def _check(self, user: dict) -> int:
        sent = 0
        with self.database.connection() as conn:
            identity = self._identity(conn, user)
            if identity is None:
                return 0
            for student_key, ref, child_name in self._targets(conn, user):
                member = pronote.child_resource(identity, ref) if ref else None
                view = pronote.grades(identity, None, member)
                had_baseline = grades_seen.has_baseline(conn, user["id"], student_key)
                fresh = set(grades_seen.remember(conn, user["id"], student_key, [g["id"] for g in view["notes"]]))
                conn.commit()
                if had_baseline and fresh:
                    published = [grade for grade in view["notes"] if grade["id"] in fresh]
                    sent += self.notifier.grades_published(user["id"], published, child_name)
        return sent
