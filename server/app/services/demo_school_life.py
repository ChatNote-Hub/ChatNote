from __future__ import annotations

from datetime import date, datetime, time, timedelta
from typing import Any

PERIODS = [("t1", "Trimestre 1", 0, 91), ("t2", "Trimestre 2", 91, 182), ("t3", "Trimestre 3", 182, 305)]

EVENTS = [
    ("absence", 9, (8, 0), (17, 0), True, ["Maladie"], "", "", "7h00", None),
    ("retard", 23, (8, 0), None, True, ["Transport scolaire"], "", "", None, 10),
    ("absence", 37, (13, 30), (15, 30), False, [], "", "", "2h00", None),
    ("sanction", 44, (10, 15), None, None, ["Bavardages répétés"], "Retenue", "Mme Girard", None, None),
    ("retard", 58, (10, 15), None, False, [], "", "", None, 5),
    ("dispense", 71, (8, 0), (17, 0), True, [], "Éducation physique et sportive", "Certificat médical", None, None),
    ("absence", 93, (8, 0), (12, 0), True, ["Rendez-vous médical"], "", "", "4h00", None),
]

MENU = [
    [
        ("Entrée", ["Carottes râpées", "Œuf mayonnaise"]),
        ("Plat", ["Poulet basquaise", "Dos de colin"]),
        ("Accompagnement", ["Riz pilaf", "Haricots verts"]),
        ("Dessert", ["Yaourt aux fruits", "Pomme"]),
    ],
    [
        ("Entrée", ["Salade de lentilles"]),
        ("Plat", ["Lasagnes", "Lasagnes végétariennes"]),
        ("Fromage", ["Emmental"]),
        ("Dessert", ["Mousse au chocolat"]),
    ],
    [
        ("Entrée", ["Taboulé"]),
        ("Plat", ["Hachis parmentier"]),
        ("Accompagnement", ["Salade verte"]),
        ("Dessert", ["Compote", "Clémentine"]),
    ],
    [
        ("Entrée", ["Velouté de potiron"]),
        ("Plat", ["Bœuf bourguignon", "Omelette"]),
        ("Accompagnement", ["Pommes vapeur"]),
        ("Dessert", ["Tarte aux pommes"]),
    ],
    [
        ("Entrée", ["Betteraves vinaigrette"]),
        ("Plat", ["Poisson pané"]),
        ("Accompagnement", ["Purée"]),
        ("Fromage", ["Camembert"]),
        ("Dessert", ["Kiwi"]),
    ],
]

LABELS = {"Riz pilaf": ["Issu de l'agriculture biologique"], "Lasagnes": ["Fait maison"], "Pomme": ["Produits locaux"]}


def _school_start(today: date) -> date:
    year = today.year if today.month >= 9 else today.year - 1
    return date(year, 9, 1)


def _iso(day: date, at: tuple[int, int] | None) -> str | None:
    return datetime.combine(day, time(*at)).isoformat() if at else None


def build(period_id: str | None, today: date | None = None) -> dict[str, Any]:
    today = today or date.today()
    start = _school_start(today)
    periods = [{"id": pid, "nom": name} for pid, name, _, _ in PERIODS]
    if not any(p["id"] == period_id for p in periods):
        seen = {
            pid
            for kind, offset, *_ in EVENTS
            for pid, _, begin, end in PERIODS
            if begin <= offset < end and start + timedelta(days=offset) <= today
        }
        period_id = next((pid for pid, *_ in reversed(PERIODS) if pid in seen), PERIODS[0][0])
    begin, end = next((b, e) for pid, _, b, e in PERIODS if pid == period_id)
    events = []
    for index, (kind, offset, at, until, justified, reasons, title, detail, hours, minutes) in enumerate(EVENTS):
        day = start + timedelta(days=offset)
        if not (begin <= offset < end) or day > today:
            continue
        events.append(
            {
                "id": f"demo-vs-{index}",
                "type": kind,
                "debut": _iso(day, at),
                "fin": _iso(day, until),
                "justifie": justified,
                "motifs": reasons,
                "titre": title,
                "detail": detail,
                "heures": hours,
                "minutes": minutes,
            }
        )
    events.sort(key=lambda event: event["debut"] or "", reverse=True)
    return {"periodes": periods, "periode": period_id, "evenements": events, "resume": summarize(events)}


def summarize(events: list[dict[str, Any]]) -> dict[str, Any]:
    absences = [event for event in events if event["type"] == "absence"]
    lateness = [event for event in events if event["type"] == "retard"]
    return {
        "absences": len(absences),
        "absencesNonJustifiees": sum(1 for event in absences if event["justifie"] is False),
        "retards": len(lateness),
        "retardsNonJustifies": sum(1 for event in lateness if event["justifie"] is False),
        "sanctions": sum(1 for event in events if event["type"] == "sanction"),
        "heures": None,
    }


def menus(day: date) -> list[dict[str, Any]]:
    if day.weekday() >= len(MENU):
        day = day + timedelta(days=7 - day.weekday())
    monday = day - timedelta(days=day.weekday())
    result = []
    for offset, courses in enumerate(MENU):
        current = monday + timedelta(days=offset)
        if current < day:
            continue
        result.append(
            {
                "date": current.isoformat(),
                "repas": [
                    {
                        "type": "midi",
                        "plats": [
                            {
                                "nom": name,
                                "aliments": [{"nom": dish, "labels": LABELS.get(dish, [])} for dish in dishes],
                            }
                            for name, dishes in courses
                        ],
                    }
                ],
            }
        )
    return result
