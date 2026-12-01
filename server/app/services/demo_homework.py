from __future__ import annotations

from datetime import date, timedelta
from typing import Any

from app.services import demo_files

TEMPLATES = [
    (
        0,
        1,
        "Mathématiques",
        "#3e6fa6",
        "Exercices 12 et 13 page 54.\nRefaire la démonstration du cours sur les suites.",
        2,
        45,
    ),
    (
        1,
        2,
        "Philosophie",
        "#8a5a9c",
        "Lire l'extrait de Descartes (Méditations, II) et relever les étapes du doute.",
        1,
        30,
    ),
    (2, 3, "SES", "#c27c2c", "Préparer l'exposé sur la croissance : plan détaillé et deux sources.", 3, 90),
    (3, 4, "Anglais", "#2f8a6b", "Learn the vocabulary list unit 5.\nWrite 150 words about your dream job.", 2, 40),
    (4, 7, "Histoire-Géographie", "#b23a2e", "Réviser le chapitre 3 pour le contrôle : dates clés et croquis.", 3, 60),
    (6, 9, "Espagnol", "#d1a12a", "Compréhension écrite : texte page 88, questions 1 à 5.", 1, 25),
]


def _monday(day: date) -> date:
    return day - timedelta(days=day.weekday())


def build(start: date, end: date) -> list[dict[str, Any]]:
    items = []
    week = _monday(start)
    while week <= end:
        for given_offset, due_offset, subject, color, text, difficulty, minutes in TEMPLATES:
            due = week + timedelta(days=due_offset)
            if due.weekday() >= 5 or not start <= due <= end:
                continue
            items.append(
                {
                    "id": f"demo-{due.isoformat()}-{subject}",
                    "matiere": subject,
                    "couleur": color,
                    "description": text,
                    "pourLe": due.isoformat(),
                    "donneLe": (week + timedelta(days=given_offset)).isoformat(),
                    "fait": False,
                    "difficulte": difficulty,
                    "dureeMinutes": minutes,
                    "liens": [],
                    "fichiers": (
                        [{"id": demo_files.MATHS_SHEET_ID, "nom": demo_files.MATHS_SHEET_NAME}]
                        if subject == "Mathématiques"
                        else []
                    ),
                }
            )
        week += timedelta(days=7)
    return sorted(items, key=lambda item: (item["pourLe"], item["matiere"]))
