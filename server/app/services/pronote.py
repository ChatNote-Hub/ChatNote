from __future__ import annotations

import threading
import time as clock
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta
from typing import Any

import upnote
from upnote import NOTSpace, PronoteSession, UpNoteError

from app.core.config import Settings
from app.core.text import display_name

LOGIN_REJECTED_HINTS = ("authentif", "identifiant", "mot de passe", "credentials")


class PronoteLoginError(Exception):
    pass


class PronoteUnavailable(Exception):
    pass


@dataclass
class PronoteIdentity:
    login: str
    full_name: str
    classe: str | None
    session: PronoteSession
    resource: upnote.Resource
    lock: threading.Lock = field(default_factory=threading.Lock)


class PronoteRegistry:
    def __init__(self, ttl: timedelta):
        self._ttl = ttl.total_seconds()
        self._items: dict[str, tuple[float, PronoteIdentity]] = {}
        self._lock = threading.Lock()

    def put(self, key: str, identity: PronoteIdentity) -> None:
        with self._lock:
            self._purge()
            self._items[key] = (clock.monotonic() + self._ttl, identity)

    def get(self, key: str) -> PronoteIdentity | None:
        with self._lock:
            self._purge()
            item = self._items.get(key)
            return item[1] if item else None

    def drop(self, key: str) -> None:
        with self._lock:
            self._items.pop(key, None)

    def _purge(self) -> None:
        now = clock.monotonic()
        for key in [k for k, (expiry, _) in self._items.items() if expiry < now]:
            del self._items[key]


def _classe_from(raw: dict[str, Any]) -> str | None:
    classe = (raw.get("ressource") or {}).get("classeDEleve") or {}
    return classe.get("label") or classe.get("L")


def login(settings: Settings, username: str, password: str) -> PronoteIdentity:
    if not settings.pronote_url:
        raise PronoteLoginError("Aucune instance PRONOTE n'est configurée.")
    try:
        if settings.pronote_use_ent:
            session = upnote.login_ent(settings.pronote_url, username, password)
        else:
            session = upnote.login(settings.pronote_url, username, password, workspace_type=NOTSpace.STUDENT)
        user = upnote.get_user(session)
    except upnote.EntLoginError as exc:
        raise PronoteLoginError(str(exc)) from exc
    except UpNoteError as exc:
        if any(hint in str(exc).lower() for hint in LOGIN_REJECTED_HINTS):
            raise PronoteLoginError(str(exc)) from exc
        raise PronoteUnavailable(str(exc)) from exc
    except ValueError as exc:
        raise PronoteLoginError(str(exc)) from exc
    except Exception as exc:
        raise PronoteUnavailable(str(exc)) from exc

    return PronoteIdentity(
        login=username.strip().lower(),
        full_name=display_name(user.full_name) or username,
        classe=_classe_from(user.raw),
        session=session,
        resource=user.resource,
    )


def _slot_view(slot: upnote.TimeSlot) -> dict[str, Any]:
    return {
        "type": "cours" if isinstance(slot, upnote.Lesson) else "retenue",
        "debut": slot.start.isoformat(),
        "fin": slot.end.isoformat(),
        "matiere": slot.subject,
        "professeurs": slot.teachers,
        "salles": slot.rooms,
        "groupes": slot.groups,
        "annule": bool(getattr(slot, "canceled", False)),
        "statut": getattr(slot, "status", None) or getattr(slot, "state", None),
        "couleur": getattr(slot, "background_color", None),
        "evaluation": bool(getattr(slot, "has_evaluation", False)),
    }


def group_by_day(slots: list[dict[str, Any]], start: date, days: int) -> list[dict[str, Any]]:
    buckets: dict[str, list[dict[str, Any]]] = {
        (start + timedelta(days=offset)).isoformat(): [] for offset in range(days)
    }
    for slot in slots:
        bucket = buckets.get(slot["debut"][:10])
        if bucket is not None:
            bucket.append(slot)
    return [{"date": day, "cours": sorted(items, key=lambda s: s["debut"])} for day, items in buckets.items()]


def timetable(identity: PronoteIdentity, start: date, days: int) -> list[dict[str, Any]]:
    begin = datetime.combine(start, time.min)
    try:
        with identity.lock:
            slots = upnote.get_timetable(
                identity.session, identity.resource, start=begin, end=begin + timedelta(days=days)
            )
    except Exception as exc:
        raise PronoteUnavailable(str(exc)) from exc
    return group_by_day([_slot_view(slot) for slot in slots], start, days)
