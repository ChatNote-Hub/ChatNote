from __future__ import annotations

from upnote import NOTSpace

ROLES = ("eleve", "parent", "professeur", "personnel", "admin")
STAFF = frozenset({"professeur", "personnel", "admin"})

FEATURES: dict[str, tuple[str, ...]] = {
    "eleve": ("aujourdhui", "messagerie", "emploi_du_temps", "devoirs", "notes", "vie_scolaire"),
    "parent": ("aujourdhui", "messagerie", "emploi_du_temps", "devoirs", "notes", "vie_scolaire"),
    "professeur": ("messagerie", "emploi_du_temps", "annonces"),
    "personnel": ("messagerie", "annonces"),
    "admin": ("administration", "messagerie", "annonces"),
}

SPACES: dict[str, int] = {
    "eleve": NOTSpace.STUDENT,
    "parent": NOTSpace.PARENT,
    "professeur": NOTSpace.TEACHER,
    "vie_scolaire": NOTSpace.SCHOOL_LIFE,
    "direction": NOTSpace.ADMINISTRATOR,
}

SPACE_ROLES: dict[int, str] = {
    NOTSpace.STUDENT: "eleve",
    NOTSpace.PARENT: "parent",
    NOTSpace.TEACHER: "professeur",
    NOTSpace.SCHOOL_LIFE: "personnel",
    NOTSpace.ADMINISTRATOR: "personnel",
    NOTSpace.ACCOMPANYING: "personnel",
}

SPACE_KEYS: dict[int, str] = {value: key for key, value in SPACES.items()}


def features(role: str) -> tuple[str, ...]:
    return FEATURES.get(role, ("messagerie",))


def can(role: str, feature: str) -> bool:
    return feature in features(role)


def role_for_space(space_type: int) -> str:
    return SPACE_ROLES.get(int(space_type), "eleve")


def can_contact(sender: dict, target: dict, family: set[str]) -> bool:
    if sender["role"] == "parent":
        return target["role"] in STAFF or target["id"] in family
    if target["role"] == "parent":
        return sender["role"] in STAFF or target["id"] in family
    return True
