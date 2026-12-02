from __future__ import annotations

from datetime import date, datetime
from typing import Any

from app.core.text import first_name, shorten

DAYS = ("lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim.")
MONTHS = ("janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc.")
EVENT_TITLES = {
    "absence": "Absence enregistrée",
    "retard": "Retard enregistré",
    "dispense": "Dispense enregistrée",
}


def _who(child_name: str | None) -> str:
    return f"{first_name(child_name)} · " if child_name else ""


def _day(value: str) -> str:
    moment = date.fromisoformat(value[:10])
    return f"{DAYS[moment.weekday()]} {moment.day} {MONTHS[moment.month - 1]}"


def _hour(value: str) -> str:
    moment = datetime.fromisoformat(value)
    return f"{moment.hour}h{moment.minute:02d}"


def _number(value: float) -> str:
    return f"{value:g}".replace(".", ",")


def _grade_text(grade: dict) -> str:
    value = grade["note"]["valeur"]
    if value is None:
        return grade["note"]["statut"] or "Non noté"
    return f"{_number(value)}/{_number(grade['sur'])}"


def _payload(title: str, body: str, url: str, tag: str) -> dict[str, Any]:
    return {"title": title, "body": shorten(body), "url": url, "tag": tag}


def grades(items: list[dict], child_name: str | None = None) -> dict[str, Any]:
    who = _who(child_name)
    if len(items) == 1:
        grade = items[0]
        body = _grade_text(grade) + (f" · {grade['commentaire']}" if grade.get("commentaire") else "")
        return _payload(f"{who}Nouvelle note en {grade['matiere']}", body, "/notes", "notes")
    body = ", ".join(f"{grade['matiere']} {_grade_text(grade)}" for grade in items[:4])
    return _payload(f"{who}{len(items)} nouvelles notes", body, "/notes", "notes")


def homework(items: list[dict], child_name: str | None = None) -> dict[str, Any]:
    who = _who(child_name)
    if len(items) == 1:
        item = items[0]
        body = f"Pour {_day(item['pourLe'])} · {item['description']}"
        return _payload(f"{who}Nouveau devoir en {item['matiere']}", body, "/devoirs", "devoirs")
    body = ", ".join(f"{item['matiere']} ({_day(item['pourLe'])})" for item in items[:4])
    return _payload(f"{who}{len(items)} nouveaux devoirs", body, "/devoirs", "devoirs")


def _lesson_line(lesson: dict) -> str:
    return f"{_day(lesson['debut'])} à {_hour(lesson['debut'])}"


def lessons(items: list[dict], child_name: str | None = None) -> dict[str, Any]:
    who = _who(child_name)
    if len(items) == 1:
        lesson = items[0]
        change = "annulé" if lesson["annule"] else "modifié"
        body = _lesson_line(lesson) + (f" · {lesson['statut']}" if lesson["statut"] else "")
        return _payload(f"{who}Cours {change} : {lesson['matiere']}", body, "/emploi-du-temps", "cours")
    body = ", ".join(f"{lesson['matiere']} {_lesson_line(lesson)}" for lesson in items[:3])
    return _payload(f"{who}{len(items)} changements d'emploi du temps", body, "/emploi-du-temps", "cours")


def _event_title(event: dict) -> str:
    if event["type"] == "sanction":
        return f"Nouvelle sanction : {event['titre']}" if event["titre"] else "Nouvelle sanction"
    return EVENT_TITLES.get(event["type"], "Nouvel événement de vie scolaire")


def school_life(items: list[dict], child_name: str | None = None) -> dict[str, Any]:
    who = _who(child_name)
    if len(items) == 1:
        event = items[0]
        parts = [_day(event["debut"]) if event["debut"] else "", ", ".join(event["motifs"]), event["detail"] or ""]
        body = " · ".join(part for part in parts if part)
        return _payload(f"{who}{_event_title(event)}", body, "/vie-scolaire", "vie_scolaire")
    body = ", ".join(_event_title(event) for event in items[:3])
    return _payload(f"{who}{len(items)} événements de vie scolaire", body, "/vie-scolaire", "vie_scolaire")


def reminder(items: list[dict], child_name: str | None = None) -> dict[str, Any]:
    subjects = ", ".join(dict.fromkeys(item["matiere"] for item in items))
    count = f"{len(items)} devoir{'s' if len(items) > 1 else ''} à faire"
    return _payload(f"{_who(child_name)}Devoirs pour demain", f"{count} : {subjects}", "/devoirs", "rappel")
