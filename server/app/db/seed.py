from __future__ import annotations

from datetime import datetime, timezone

from psycopg import Connection

from app.core.config import DEMO_ESTABLISHMENT_ID, Settings
from app.repositories import conversations, establishments, families, messages, users

DEMO_STUDENT = "eleve-camille-bernard"
DEMO_PARENT = "parent-sophie-bernard"
DEMO_TEACHER = "personnel-girard"

USERS = [
    ("eleve-camille-bernard", "camille.bernard", "Camille Bernard", "eleve", "Terminale G3", None),
    ("eleve-lucas-martin", None, "Lucas Martin", "eleve", "Terminale G3", None),
    ("eleve-ines-tessier", None, "Inès Tessier", "eleve", "Terminale G3", None),
    ("eleve-nolan-perrot", None, "Nolan Perrot", "eleve", "Première G1", None),
    ("eleve-lea-fabre", None, "Léa Fabre", "eleve", "Première G1", None),
    ("personnel-girard", "prof.girard", "Mme Girard", "professeur", None, "Professeure de mathématiques"),
    ("personnel-vie-scolaire", None, "Vie scolaire", "personnel", None, "Bureau des CPE"),
    ("personnel-cdi", None, "CDI", "personnel", None, "Centre de documentation"),
    ("admin-vie-scolaire", "admin.lycee", "Administration", "admin", None, "Vie scolaire"),
    (DEMO_PARENT, "parent.bernard", "Sophie Bernard", "parent", None, "Parent de Camille Bernard"),
]

FAMILIES = [(DEMO_PARENT, DEMO_STUDENT)]

CONVERSATIONS = [
    (
        "girard-maths",
        "direct",
        None,
        [DEMO_STUDENT, "personnel-girard"],
        True,
        [
            (
                "personnel-girard",
                "Bonjour Camille, avez-vous pu avancer sur l'exercice 12 du chapitre sur les suites ?",
                "2026-09-10T14:58",
            ),
            (
                DEMO_STUDENT,
                "Bonjour Madame, oui, j'ai terminé les questions 1 et 2, la 3 me pose encore souci.",
                "2026-09-10T15:10",
            ),
            (
                "personnel-girard",
                "Pas de problème, on reprend le raisonnement par récurrence ensemble mercredi en cours.",
                "2026-09-10T15:42",
            ),
        ],
    ),
    (
        "terminale-g3",
        "group",
        "Terminale G3",
        [DEMO_STUDENT, "eleve-lucas-martin", "eleve-ines-tessier"],
        False,
        [
            ("eleve-lucas-martin", "Quelqu'un a les photos du tableau du cours de SES d'hier ?", "2026-09-11T05:50"),
            ("eleve-ines-tessier", "Je les envoie ce midi, j'ai cours toute la matinée.", "2026-09-11T06:15"),
        ],
    ),
    (
        "vie-scolaire",
        "direct",
        None,
        [DEMO_STUDENT, "personnel-vie-scolaire"],
        False,
        [
            (
                "personnel-vie-scolaire",
                "Votre justificatif d'absence du 5 septembre a bien été enregistré.",
                "2026-09-09T09:20",
            )
        ],
    ),
    (
        "cdi",
        "direct",
        None,
        [DEMO_STUDENT, "personnel-cdi"],
        True,
        [
            (
                "personnel-cdi",
                "Le livre que vous avez réservé, « Les Misérables », est disponible au comptoir.",
                "2026-09-08T12:05",
            )
        ],
    ),
]


def _utc(value: str) -> datetime:
    return datetime.fromisoformat(value).replace(tzinfo=timezone.utc)


def sync_demo_establishment(conn: Connection, settings: Settings) -> None:
    establishments.upsert(
        conn,
        establishment_id=DEMO_ESTABLISHMENT_ID,
        nom=settings.demo_establishment_name,
        ville=settings.demo_establishment_city,
        pronote_url=None,
    )


def sync_demo_people(conn: Connection) -> None:
    for user_id, login, nom, role, classe, fonction in USERS:
        existing = users.get_in(conn, DEMO_ESTABLISHMENT_ID, user_id)
        if existing is None:
            users.create(
                conn,
                establishment_id=DEMO_ESTABLISHMENT_ID,
                user_id=user_id,
                login=login,
                nom=nom,
                role=role,
                classe=classe,
                fonction=fonction,
                source="demo",
            )
        elif (existing["role"], existing["login"]) != (role, login):
            users.update(conn, user_id, {"role": role, "login": login, "fonction": fonction})
    for parent_id, child_id in FAMILIES:
        families.link(conn, parent_id, child_id)
    if conversations.get(conn, "parent-vie-scolaire") is None:
        conversations.create(
            conn,
            establishment_id=DEMO_ESTABLISHMENT_ID,
            conversation_id="parent-vie-scolaire",
            kind="direct",
            members=[DEMO_PARENT, "personnel-vie-scolaire"],
        )
        messages.add(
            conn,
            "parent-vie-scolaire",
            "personnel-vie-scolaire",
            "Bonjour Madame, la réunion parents-professeurs de Terminale G3 aura lieu le 12 décembre à 17 h.",
            created_at=_utc("2026-09-12T08:30"),
        )


def seed_demo(conn: Connection, settings: Settings) -> None:
    sync_demo_establishment(conn, settings)
    sync_demo_people(conn)
    for conversation_id, kind, nom, members, read, thread in CONVERSATIONS:
        conversations.create(
            conn,
            establishment_id=DEMO_ESTABLISHMENT_ID,
            conversation_id=conversation_id,
            kind=kind,
            nom=nom,
            members=members,
            class_name=nom if kind == "group" else None,
        )
        for author, contenu, created_at in thread:
            messages.add(conn, conversation_id, author, contenu, created_at=_utc(created_at))
        if read:
            conversations.mark_read(conn, conversation_id, DEMO_STUDENT)
