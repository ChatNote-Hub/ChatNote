from __future__ import annotations

import re
import secrets
import unicodedata


def slugify(text: str) -> str:
    normalized = unicodedata.normalize("NFD", text.lower())
    stripped = "".join(ch for ch in normalized if not unicodedata.combining(ch))
    return re.sub(r"[^a-z0-9]+", "-", stripped).strip("-") or "x"


def new_id(prefix: str, label: str) -> str:
    return f"{prefix}-{slugify(label)[:32]}-{secrets.token_hex(3)}"


def initials(name: str) -> str:
    parts = [part for part in re.split(r"[\s\-]+", name) if part]
    if not parts:
        return "?"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[-1][0]).upper()


def display_name(pronote_name: str) -> str:
    parts = pronote_name.split()
    upper = [part for part in parts if part.isupper() and len(part) > 1]
    rest = [part for part in parts if part not in upper]
    if upper and rest:
        return " ".join([*rest, *(part.capitalize() for part in upper)])
    return pronote_name


def first_name(name: str) -> str:
    return name.split(" ")[0]


def shorten(text: str, limit: int = 140) -> str:
    text = " ".join(text.split())
    return text if len(text) <= limit else text[: limit - 1] + "…"


def normalize(text: str) -> str:
    decomposed = unicodedata.normalize("NFD", text.casefold())
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch))
