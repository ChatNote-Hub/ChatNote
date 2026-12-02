from __future__ import annotations

from typing import Any

PRONOTE_ALERTS = ("notes", "devoirs", "cours", "vie_scolaire", "rappel")


def resolve(stored: dict[str, Any] | None) -> dict[str, bool]:
    stored = stored or {}
    return {key: bool(stored.get(key, True)) for key in PRONOTE_ALERTS}


def merge(stored: dict[str, Any] | None, changes: dict[str, bool]) -> dict[str, bool]:
    current = resolve(stored)
    current.update({key: bool(value) for key, value in changes.items() if key in PRONOTE_ALERTS})
    return current
