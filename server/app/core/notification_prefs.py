from __future__ import annotations

from typing import Any

PRONOTE_ALERTS = ("notes", "devoirs", "cours", "vie_scolaire", "rappel")
KEYS = (*PRONOTE_ALERTS, "apercu")
HIDDEN_PREVIEW = {"title": "Nouvelle notification", "body": "Ouvre l'appli pour la lire."}


def resolve(stored: dict[str, Any] | None) -> dict[str, bool]:
    stored = stored or {}
    return {key: bool(stored.get(key, True)) for key in KEYS}


def merge(stored: dict[str, Any] | None, changes: dict[str, bool]) -> dict[str, bool]:
    current = resolve(stored)
    current.update({key: bool(value) for key, value in changes.items() if key in KEYS})
    return current


def shown(payload: dict[str, Any], prefs: dict[str, Any] | None) -> dict[str, Any]:
    return payload if resolve(prefs)["apercu"] else {**payload, **HIDDEN_PREVIEW}
