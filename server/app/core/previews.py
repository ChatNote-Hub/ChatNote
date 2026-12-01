from __future__ import annotations

from typing import Any


def message_preview(kind: str | None, contenu: str, payload: dict[str, Any] | None) -> str:
    data = payload or {}
    if kind == "cours":
        label = f"Cours partagé · {data.get('matiere') or 'Cours'}"
    elif kind == "emploi_du_temps":
        days = len(data.get("jours") or [])
        label = "Emploi du temps partagé" + (f" · {days} jour{'s' if days > 1 else ''}" if days else "")
    elif kind == "sondage":
        label = f"Sondage · {data.get('question', '')}".rstrip(" ·")
    else:
        return contenu
    return f"{label} — {contenu}" if contenu else label
