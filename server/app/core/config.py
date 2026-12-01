from __future__ import annotations

import os
from dataclasses import dataclass


def _flag(name: str, default: bool) -> bool:
    value = os.environ.get(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _list(name: str) -> list[str]:
    return [item.strip() for item in os.environ.get(name, "").split(",") if item.strip()]


@dataclass(frozen=True)
class DemoAccount:
    identifiant: str
    mot_de_passe: str
    user_id: str


@dataclass(frozen=True)
class Settings:
    database_url: str = "postgresql://chatnote:chatnote@localhost:5432/chatnote"
    establishment_name: str = "Lycée Jean Moulin"
    establishment_city: str = "Poitiers"
    pronote_url: str | None = None
    pronote_use_ent: bool = False
    admin_logins: frozenset[str] = frozenset()
    demo_enabled: bool = True
    demo_accounts: tuple[DemoAccount, ...] = ()
    session_ttl_minutes: int = 480
    cookie_secure: bool = False
    cors_origins: tuple[str, ...] = ()
    login_attempts: int = 10
    login_window_seconds: int = 600

    def demo_account(self, identifiant: str) -> DemoAccount | None:
        return next((a for a in self.demo_accounts if a.identifiant == identifiant), None)


def default_demo_accounts() -> tuple[DemoAccount, ...]:
    return (
        DemoAccount(
            "camille.bernard",
            os.environ.get("CHATNOTE_DEMO_STUDENT_PASSWORD", "lycee2026"),
            "eleve-camille-bernard",
        ),
        DemoAccount(
            "admin.lycee",
            os.environ.get("CHATNOTE_DEMO_ADMIN_PASSWORD", "admin2026"),
            "admin-vie-scolaire",
        ),
    )


def load_settings() -> Settings:
    demo_enabled = _flag("CHATNOTE_DEMO", True)
    return Settings(
        database_url=os.environ.get("DATABASE_URL", Settings.database_url),
        establishment_name=os.environ.get("CHATNOTE_ESTABLISHMENT", Settings.establishment_name),
        establishment_city=os.environ.get("CHATNOTE_CITY", Settings.establishment_city),
        pronote_url=os.environ.get("CHATNOTE_PRONOTE_URL") or None,
        pronote_use_ent=_flag("CHATNOTE_PRONOTE_ENT", False),
        admin_logins=frozenset(login.lower() for login in _list("CHATNOTE_ADMINS")),
        demo_enabled=demo_enabled,
        demo_accounts=default_demo_accounts() if demo_enabled else (),
        session_ttl_minutes=int(os.environ.get("CHATNOTE_SESSION_TTL_MINUTES", "480")),
        cookie_secure=_flag("CHATNOTE_COOKIE_SECURE", False),
        cors_origins=tuple(_list("CHATNOTE_CORS_ORIGINS")),
    )
