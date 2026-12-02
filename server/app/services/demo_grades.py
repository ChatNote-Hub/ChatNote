from __future__ import annotations

from datetime import date, timedelta
from typing import Any

SUBJECTS = {
    "Mathématiques": "#3e6fa6",
    "Philosophie": "#8a5a9c",
    "SES": "#c27c2c",
    "Anglais": "#2f8a6b",
    "Histoire-Géographie": "#b23a2e",
    "Espagnol": "#d1a12a",
    "EPS": "#5b6b3a",
}

PERIODS = [("t1", "Trimestre 1", 0, 91), ("t2", "Trimestre 2", 91, 182), ("t3", "Trimestre 3", 182, 305)]

GRADES = [
    ("t1", 12, "Mathématiques", 14.5, 20, 2, 11.8, 4.0, 19.0, "Contrôle : suites numériques"),
    ("t1", 15, "Anglais", 16.0, 20, 1, 13.2, 7.0, 18.5, "Oral : présentation"),
    ("t1", 22, "SES", 12.0, 20, 2, 11.1, 5.5, 17.0, "Dissertation"),
    ("t1", 29, "Philosophie", 9.5, 20, 2, 10.4, 3.0, 16.0, "Explication de texte"),
    ("t1", 36, "Histoire-Géographie", 15.0, 20, 1, 12.6, 6.0, 18.0, "Croquis"),
    ("t1", 43, "Mathématiques", 8.0, 10, 1, 6.3, 2.0, 10.0, "Interrogation : récurrence"),
    ("t1", 50, "Espagnol", 13.5, 20, 1, 12.0, 8.0, 17.5, "Compréhension écrite"),
    ("t1", 57, "EPS", 16.5, 20, 1, 14.2, 9.0, 19.0, "Demi-fond"),
    ("t1", 64, "SES", None, 20, 1, 10.8, 4.0, 16.0, "Exposé"),
    ("t1", 71, "Mathématiques", 17.0, 20, 2, 12.4, 5.0, 19.5, "Devoir maison : fonctions"),
    ("t1", 78, "Anglais", 13.0, 20, 2, 12.1, 6.5, 18.0, "Expression écrite"),
    ("t1", 85, "Philosophie", 11.5, 20, 2, 10.9, 4.5, 16.5, "Dissertation : la conscience"),
    ("t2", 95, "Histoire-Géographie", 12.5, 20, 2, 11.7, 5.0, 17.0, "Composition"),
    ("t2", 99, "Mathématiques", 15.5, 20, 2, 11.2, 4.0, 18.0, "Contrôle : limites"),
]

STATUS = {None: "Absent"}


def _school_start(today: date) -> date:
    year = today.year if today.month >= 9 else today.year - 1
    return date(year, 9, 1)


def _value(value: float | None, status: str | None = None) -> dict[str, Any]:
    return {"valeur": value, "statut": status}


def _average(grades: list[dict[str, Any]], key: str = "note") -> float | None:
    weighted = [(g[key]["valeur"] / g["sur"] * 20, g["coefficient"]) for g in grades if g[key]["valeur"] is not None]
    total = sum(coefficient for _, coefficient in weighted)
    if not total:
        return None
    return round(sum(value * coefficient for value, coefficient in weighted) / total, 2)


def periods(today: date | None = None) -> tuple[list[dict[str, Any]], str]:
    today = today or date.today()
    start = _school_start(today)
    graded = {period_id for period_id, offset, *_ in GRADES if start + timedelta(days=offset) <= today}
    current = next((period_id for period_id, *_ in reversed(PERIODS) if period_id in graded), PERIODS[0][0])
    return [{"id": period_id, "nom": name} for period_id, name, _, _ in PERIODS], current


def build(period_id: str | None, today: date | None = None) -> dict[str, Any]:
    today = today or date.today()
    start = _school_start(today)
    all_periods, current = periods(today)
    period_id = period_id if any(p["id"] == period_id for p in all_periods) else current
    grades = []
    for index, (grade_period, offset, subject, value, out_of, coefficient, avg, low, high, comment) in enumerate(
        GRADES
    ):
        day = start + timedelta(days=offset)
        if grade_period != period_id or day > today:
            continue
        grades.append(
            {
                "id": f"demo-note-{index}",
                "matiere": subject,
                "couleur": SUBJECTS[subject],
                "date": day.isoformat(),
                "note": _value(value, None if value is not None else STATUS[None]),
                "sur": out_of,
                "coefficient": coefficient,
                "moyenneClasse": _value(avg),
                "min": _value(low),
                "max": _value(high),
                "commentaire": comment,
                "bonus": False,
                "facultatif": False,
            }
        )
    grades.sort(key=lambda grade: (grade["date"], grade["id"]), reverse=True)
    subjects = []
    for subject, color in SUBJECTS.items():
        own = [grade for grade in grades if grade["matiere"] == subject]
        if not own:
            continue
        subjects.append(
            {
                "nom": subject,
                "couleur": color,
                "moyenne": _value(_average(own)),
                "moyenneClasse": _value(_average(own, "moyenneClasse")),
                "min": _value(min(g["min"]["valeur"] for g in own)),
                "max": _value(max(g["max"]["valeur"] for g in own)),
                "sur": 20,
            }
        )
    student = [s["moyenne"]["valeur"] for s in subjects if s["moyenne"]["valeur"] is not None]
    classes = [s["moyenneClasse"]["valeur"] for s in subjects if s["moyenneClasse"]["valeur"] is not None]
    return {
        "periodes": all_periods,
        "periode": period_id,
        "moyenne": _value(round(sum(student) / len(student), 2) if student else None),
        "moyenneClasse": _value(round(sum(classes) / len(classes), 2) if classes else None),
        "matieres": subjects,
        "notes": grades,
    }
