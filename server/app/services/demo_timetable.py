from __future__ import annotations

from datetime import date, timedelta
from typing import Any

from app.services.pronote import group_by_day

WEEK = {
    0: [
        ("08:00", "10:00", "Mathématiques", "Mme Girard", "B204", "#3e6fa6"),
        ("10:15", "12:15", "Philosophie", "M. Laurent", "A102", "#8a5a9c"),
        ("14:00", "16:00", "SES", "Mme Rossi", "C011", "#c27c2c"),
    ],
    1: [
        ("08:00", "09:00", "Anglais", "Mr Hughes", "B110", "#2f8a6b"),
        ("09:00", "11:00", "Histoire-Géographie", "M. Petit", "A201", "#b23a2e"),
        ("13:00", "15:00", "Mathématiques", "Mme Girard", "B204", "#3e6fa6"),
    ],
    2: [
        ("08:00", "10:00", "SES", "Mme Rossi", "C011", "#c27c2c"),
        ("10:15", "12:15", "EPS", "M. Morel", "Gymnase", "#5b6270"),
    ],
    3: [
        ("08:00", "10:00", "Philosophie", "M. Laurent", "A102", "#8a5a9c"),
        ("10:15", "11:15", "Espagnol", "Mme Ortega", "B112", "#d1a12a"),
        ("14:00", "16:00", "Mathématiques", "Mme Girard", "B204", "#3e6fa6"),
    ],
    4: [
        ("08:00", "10:00", "Histoire-Géographie", "M. Petit", "A201", "#b23a2e"),
        ("10:15", "12:15", "Anglais", "Mr Hughes", "B110", "#2f8a6b"),
    ],
}

CANCELED = {(3, "Espagnol"): "Prof. absent"}
EVALUATIONS = {(1, "Mathématiques")}


def build(start: date, days: int) -> list[dict[str, Any]]:
    slots = []
    for offset in range(days):
        day = start + timedelta(days=offset)
        weekday = day.weekday()
        for begin, end, subject, teacher, room, color in WEEK.get(weekday, []):
            status = CANCELED.get((weekday, subject))
            slots.append(
                {
                    "type": "cours",
                    "debut": f"{day.isoformat()}T{begin}:00",
                    "fin": f"{day.isoformat()}T{end}:00",
                    "matiere": subject,
                    "professeurs": [teacher],
                    "salles": [room],
                    "groupes": [],
                    "annule": status is not None,
                    "statut": status,
                    "couleur": color,
                    "evaluation": (weekday, subject) in EVALUATIONS,
                }
            )
    return group_by_day(slots, start, days)
