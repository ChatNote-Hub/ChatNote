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
    elif kind == "devoir":
        due = data.get("pourLe") or ""
        when = f" pour le {due[8:10]}/{due[5:7]}" if len(due) == 10 else ""
        label = f"Devoir · {data.get('matiere') or 'Devoir'}{when}"
    elif kind == "annonce":
        label = f"Annonce · {data.get('titre', '')}".rstrip(" ·")
    elif kind == "chiffre":
        return "Message chiffré de bout en bout"
    elif kind == "image":
        label = "Photo"
    elif kind == "fichier":
        label = f"Fichier · {data.get('nom', '')}".rstrip(" ·")
    elif kind == "vocal":
        seconds = round((data.get("dureeMs") or 0) / 1000)
        label = f"Message vocal · {seconds // 60}:{seconds % 60:02d}" if seconds else "Message vocal"
    else:
        return contenu
    return f"{label} — {contenu}" if contenu else label
