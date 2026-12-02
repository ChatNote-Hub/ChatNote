from __future__ import annotations

import logging
import re
import socket
import threading
import time as clock
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta
from typing import Any
from urllib.parse import urlparse

import requests
import upnote
from upnote import NOTSpace, PronoteSession, UpNoteError

from app.core.roles import SPACE_KEYS, SPACES, role_for_space
from app.core.text import display_name

logger = logging.getLogger(__name__)

RESOLVE_TIMEOUT = 8.0
LOGIN_REJECTED_HINTS = ("authentif", "identifiant", "mot de passe", "credentials", "incorrect")


class PronoteLoginError(Exception):
    pass


class PronoteUnavailable(Exception):
    pass


class NotPronote(Exception):
    pass


class ChildNotFound(Exception):
    pass


@dataclass(frozen=True)
class InstanceInfo:
    url: str
    nom: str
    version: str
    ent_url: str | None
    espaces: tuple[str, ...]

    def as_dict(self) -> dict[str, Any]:
        return {
            "url": self.url,
            "nom": self.nom,
            "version": self.version,
            "ent": {"actif": self.ent_url is not None, "url": self.ent_url},
            "espaces": list(self.espaces),
            "methodes": ["ent" if self.ent_url else "identifiants", "qrcode"],
        }


@dataclass
class PronoteIdentity:
    login: str
    full_name: str
    classe: str | None
    pronote_url: str
    establishment_name: str
    session: PronoteSession
    resource: upnote.Resource
    role: str = "eleve"
    children: list[upnote.Child] = field(default_factory=list)
    user_raw: dict[str, Any] = field(default_factory=dict)
    mobile_token: upnote.MobileToken | None = None
    attachments: dict[str, upnote.HomeworkAttachment] = field(default_factory=dict)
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


def normalize_url(url: str) -> str:
    return upnote.Instance.clean_url(url.strip())


def _host_label(url: str) -> str:
    return urlparse(url).hostname or url


def _is_dns_failure(error: BaseException | None, depth: int = 0) -> bool:
    if error is None or depth > 6:
        return False
    if isinstance(error, socket.gaierror) or type(error).__name__ == "NameResolutionError":
        return True
    nested = [error.__cause__, error.__context__, getattr(error, "reason", None)]
    nested += [arg for arg in getattr(error, "args", ()) if isinstance(arg, BaseException)]
    return any(_is_dns_failure(item, depth + 1) for item in nested if item is not error)


def resolve(url: str) -> InstanceInfo:
    try:
        instance = upnote.Instance.create_from_url(url, timeout=RESOLVE_TIMEOUT)
    except requests.HTTPError as exc:
        raise NotPronote("Aucun PRONOTE n'a été trouvé à cette adresse.") from exc
    except ValueError as exc:
        raise NotPronote("Cette adresse ne correspond pas à un PRONOTE.") from exc
    except requests.RequestException as exc:
        if _is_dns_failure(exc):
            raise NotPronote("Aucun PRONOTE n'existe à cette adresse.") from exc
        logger.warning("PRONOTE unreachable at %s: %s", url, exc)
        raise PronoteUnavailable("Le serveur PRONOTE ne répond pas.") from exc
    spaces = list(dict.fromkeys(SPACE_KEYS[w.type] for w in instance.workspaces if w.type in SPACE_KEYS))
    return InstanceInfo(
        url=instance.source,
        nom=instance.name or _host_label(instance.source),
        version=".".join(str(part) for part in instance.version),
        ent_url=instance.cas.url if instance.cas else None,
        espaces=tuple(spaces),
    )


def _classe_from(raw: dict[str, Any]) -> str | None:
    classe = (raw.get("ressource") or {}).get("classeDEleve") or {}
    return classe.get("label") or classe.get("L")


def _identity(
    session: PronoteSession,
    login: str,
    pronote_url: str,
    establishment_name: str,
    mobile_token: upnote.MobileToken | None = None,
    space_type: int | None = None,
) -> PronoteIdentity:
    user = upnote.get_user(session)
    workspace = getattr(session, "workspace", None)
    kind = space_type if space_type is not None else getattr(workspace, "type", NOTSpace.STUDENT)
    role = role_for_space(kind)
    return PronoteIdentity(
        login=login.strip().lower(),
        full_name=display_name(user.full_name) or login,
        classe=_classe_from(user.raw),
        pronote_url=pronote_url,
        establishment_name=establishment_name,
        session=session,
        resource=user.resource,
        role=role,
        children=user.children if role == "parent" else [],
        user_raw=user.raw,
        mobile_token=mobile_token,
    )


def _guard(action):
    try:
        return action()
    except (upnote.EntLoginError, upnote.QrCodeError) as exc:
        raise PronoteLoginError(str(exc)) from exc
    except UpNoteError as exc:
        if any(hint in str(exc).lower() for hint in LOGIN_REJECTED_HINTS):
            raise PronoteLoginError(str(exc)) from exc
        raise PronoteUnavailable(str(exc)) from exc
    except ValueError as exc:
        raise PronoteLoginError(str(exc)) from exc
    except Exception as exc:
        raise PronoteUnavailable(str(exc)) from exc


def _space_type(space: str) -> int:
    if space not in SPACES:
        raise PronoteLoginError("Espace PRONOTE inconnu.")
    return int(SPACES[space])


def login_credentials(url: str, username: str, password: str, space: str = "eleve") -> PronoteIdentity:
    info = resolve(url)
    space_type = _space_type(space)

    def run() -> PronoteIdentity:
        session = upnote.login(info.url, username, password, workspace_type=space_type)
        return _identity(session, username, info.url, info.nom, space_type=space_type)

    return _guard(run)


ENT_PAGES = {
    "eleve": "eleve",
    "parent": "parent",
    "professeur": "professeur",
    "vie_scolaire": "viescolaire",
    "direction": "direction",
}


def login_ent(url: str, username: str, password: str, space: str = "eleve") -> PronoteIdentity:
    info = resolve(url)
    if info.ent_url is None:
        raise PronoteLoginError("Cet établissement ne passe pas par un ENT.")
    space_type = _space_type(space)

    def run() -> PronoteIdentity:
        session = upnote.login_ent(f"{info.url}{ENT_PAGES[space]}.html", username, password)
        return _identity(session, username, info.url, info.nom, space_type=space_type)

    return _guard(run)


def login_qrcode(qr_code: str, pin: str) -> PronoteIdentity:
    def run() -> PronoteIdentity:
        session, token = upnote.login_qrcode(qr_code, pin, upnote.new_device_uuid())
        pronote_url = normalize_url(token.url)
        try:
            name = resolve(pronote_url).nom
        except (NotPronote, PronoteUnavailable):
            name = _host_label(pronote_url)
        return _identity(session, token.username, pronote_url, name, token)

    return _guard(run)


def login_token(token: upnote.MobileToken, establishment_name: str) -> PronoteIdentity:
    def run() -> PronoteIdentity:
        session, next_token = upnote.login_token(token.url, token.username, token.token, token.device_uuid)
        return _identity(session, next_token.username, normalize_url(token.url), establishment_name, next_token)

    return _guard(run)


def nearby(latitude: float, longitude: float, timeout: float) -> list[upnote.GeoInstance]:
    try:
        return upnote.find_instances(latitude, longitude, timeout=timeout)
    except (requests.RequestException, ValueError) as exc:
        raise PronoteUnavailable(str(exc)) from exc


def _slot_view(slot: upnote.TimeSlot) -> dict[str, Any]:
    return {
        "type": "cours" if isinstance(slot, upnote.Lesson) else "retenue",
        "debut": slot.start.isoformat(),
        "fin": slot.end.isoformat(),
        "matiere": display_subject(slot.subject),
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


def child_resource(identity: PronoteIdentity, pronote_ref: str | None) -> upnote.Resource | None:
    if identity.role != "parent":
        return None
    for child in identity.children:
        if pronote_ref is None or child.resource.id == pronote_ref:
            return child.resource
    raise ChildNotFound(pronote_ref)


def timetable(
    identity: PronoteIdentity, start: date, days: int, member: upnote.Resource | None = None
) -> list[dict[str, Any]]:
    begin = datetime.combine(start, time.min)
    try:
        with identity.lock:
            slots = upnote.get_timetable(
                identity.session, member or identity.resource, start=begin, end=begin + timedelta(days=days)
            )
    except Exception as exc:
        raise PronoteUnavailable(str(exc)) from exc
    return group_by_day([_slot_view(slot) for slot in slots], start, days)


def _homework_view(item: upnote.Homework) -> dict[str, Any]:
    links = [
        {"nom": attachment.name, "url": attachment.url}
        for attachment in item.attachments
        if attachment.kind == "link" and attachment.url and urlparse(attachment.url).scheme in {"http", "https"}
    ]
    return {
        "id": item.id,
        "matiere": display_subject(item.subject),
        "couleur": item.color,
        "description": item.description,
        "pourLe": item.due_date.isoformat(),
        "donneLe": item.given_date.isoformat() if item.given_date else None,
        "fait": item.done,
        "difficulte": item.difficulty,
        "dureeMinutes": item.duration_minutes,
        "liens": links,
        "fichiers": [
            {"id": attachment.id, "nom": attachment.name}
            for attachment in item.attachments
            if attachment.kind == "file"
        ],
    }


def homework(
    identity: PronoteIdentity, start: date, end: date, member: upnote.Resource | None = None
) -> list[dict[str, Any]]:
    try:
        with identity.lock:
            items = (
                upnote.get_homework(identity.session, start, end, member=member)
                if member is not None
                else upnote.get_homework(identity.session, start, end)
            )
            identity.attachments.update(
                {
                    attachment.id: attachment
                    for item in items
                    for attachment in item.attachments
                    if attachment.kind == "file" and attachment.id
                }
            )
    except Exception as exc:
        raise PronoteUnavailable(str(exc)) from exc
    return [_homework_view(item) for item in items]


class AttachmentNotFound(Exception):
    pass


class AttachmentTooLarge(Exception):
    pass


def download_attachment(identity: PronoteIdentity, attachment_id: str, max_bytes: int) -> upnote.AttachmentContent:
    attachment = identity.attachments.get(attachment_id)
    if attachment is None:
        raise AttachmentNotFound(attachment_id)
    try:
        with identity.lock:
            return upnote.fetch_attachment(identity.session, attachment, max_bytes=max_bytes)
    except upnote.AttachmentTooLarge as exc:
        raise AttachmentTooLarge(attachment_id) from exc
    except Exception as exc:
        raise PronoteUnavailable(str(exc)) from exc


def set_homework_done(identity: PronoteIdentity, homework_id: str, done: bool) -> None:
    try:
        with identity.lock:
            upnote.set_homework_done(identity.session, homework_id, done)
    except Exception as exc:
        raise PronoteUnavailable(str(exc)) from exc


def _value_view(value: upnote.GradeValue) -> dict[str, Any]:
    return {"valeur": value.value, "statut": value.status}


def _periods_source(identity: PronoteIdentity, member: upnote.Resource | None) -> upnote.User:
    resource = identity.user_raw.get("ressource") or {}
    if member is not None:
        for child in resource.get("listeRessources") or []:
            if isinstance(child, dict) and str(child.get("id")) == member.id and child.get("listeOngletsPourPeriodes"):
                resource = child
                break
    return upnote.User(full_name=identity.full_name, resource=identity.resource, raw={"ressource": resource})


def grades(identity: PronoteIdentity, period_id: str | None, member: upnote.Resource | None = None) -> dict[str, Any]:
    periods, default = upnote.get_periods(_periods_source(identity, member))
    period = next((p for p in periods if p.id == period_id), default)
    if period is None:
        return {"periodes": [], "periode": None, "moyenne": None, "moyenneClasse": None, "matieres": [], "notes": []}
    try:
        with identity.lock:
            overview = upnote.get_grades(identity.session, period, member=member)
    except Exception as exc:
        raise PronoteUnavailable(str(exc)) from exc
    return {
        "periodes": [{"id": p.id, "nom": p.name} for p in periods],
        "periode": period.id,
        "moyenne": _value_view(overview.overall),
        "moyenneClasse": _value_view(overview.overall_class),
        "matieres": [
            {
                "nom": display_subject(subject.subject),
                "couleur": subject.color,
                "moyenne": _value_view(subject.student),
                "moyenneClasse": _value_view(subject.class_average),
                "min": _value_view(subject.minimum),
                "max": _value_view(subject.maximum),
                "sur": subject.out_of,
            }
            for subject in overview.subjects
        ],
        "notes": [
            {
                "id": grade.id,
                "matiere": display_subject(grade.subject),
                "couleur": grade.color,
                "date": grade.date.isoformat() if grade.date else None,
                "note": _value_view(grade.value),
                "sur": grade.out_of,
                "coefficient": grade.coefficient,
                "moyenneClasse": _value_view(grade.average),
                "min": _value_view(grade.minimum),
                "max": _value_view(grade.maximum),
                "commentaire": grade.comment,
                "bonus": grade.is_bonus,
                "facultatif": grade.is_optional,
            }
            for grade in overview.grades
        ],
    }


SUBJECT_ACRONYMS = frozenset(
    {"AP", "DNL", "EMC", "EPI", "EPS", "HGGSP", "HLP", "LCA", "LLCER", "NSI", "PSE", "SES", "SI", "SNT", "SVT", "TPE"}
)
WORD = re.compile(r"\w+")


def _subject_word(match: re.Match[str]) -> str:
    word = match.group(0)
    return word if word in SUBJECT_ACRONYMS or any(char.isdigit() for char in word) else word.lower()


def _subject_part(part: str) -> str:
    if any(char.islower() for char in part):
        return part
    text = WORD.sub(_subject_word, part)
    return text[:1].upper() + text[1:]


def display_subject(name: str | None) -> str | None:
    if not name:
        return name
    return " > ".join(_subject_part(part) for part in name.split(" > "))


def school_life(
    identity: PronoteIdentity, period_id: str | None, member: upnote.Resource | None = None
) -> dict[str, Any]:
    periods, default = upnote.presence.get_periods(_periods_source(identity, member))
    period = next((p for p in periods if p.id == period_id), default)
    if period is None:
        return {"periodes": [], "periode": None, "evenements": [], "resume": None}
    year = date.today().year if date.today().month >= 9 else date.today().year - 1
    try:
        with identity.lock:
            found = upnote.get_presence(identity.session, period, date(year, 9, 1), date(year + 1, 8, 31), member)
    except Exception as exc:
        raise PronoteUnavailable(str(exc)) from exc
    events = [
        {
            "id": event.id,
            "type": event.kind,
            "debut": event.start.isoformat() if event.start else None,
            "fin": event.end.isoformat() if event.end else None,
            "justifie": event.justified,
            "motifs": [display_subject(reason) for reason in event.reasons],
            "titre": display_subject(event.title) if event.title else "",
            "detail": event.detail,
            "heures": event.hours,
            "minutes": event.minutes,
        }
        for event in found.events
    ]
    absences = next((summary for summary in found.summaries if summary.kind == "absence"), None)
    lateness = [event for event in events if event["type"] == "retard"]
    resume = {
        "absences": int(absences.total) if absences else sum(1 for e in events if e["type"] == "absence"),
        "absencesNonJustifiees": int(absences.unjustified)
        if absences
        else sum(1 for e in events if e["type"] == "absence" and e["justifie"] is False),
        "retards": len(lateness),
        "retardsNonJustifies": sum(1 for event in lateness if event["justifie"] is False),
        "sanctions": sum(1 for event in events if event["type"] == "sanction"),
        "heures": absences.hours if absences else None,
    }
    return {
        "periodes": [{"id": p.id, "nom": p.name} for p in periods],
        "periode": period.id,
        "evenements": events,
        "resume": resume,
    }


def canteen(identity: PronoteIdentity, day: date) -> list[dict[str, Any]]:
    try:
        with identity.lock:
            found = upnote.get_menus(identity.session, day)
    except Exception as exc:
        raise PronoteUnavailable(str(exc)) from exc
    return [
        {
            "date": menu.day.isoformat(),
            "repas": [
                {
                    "type": meal.kind,
                    "plats": [
                        {
                            "nom": course.name,
                            "aliments": [{"nom": dish.name, "labels": dish.labels} for dish in course.dishes],
                        }
                        for course in meal.courses
                    ],
                }
                for meal in menu.meals
            ],
        }
        for menu in found
        if menu.day >= day
    ]
