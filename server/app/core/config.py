from __future__ import annotations

import os
from dataclasses import dataclass

DEMO_ESTABLISHMENT_ID = "demo"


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
    role: str = "eleve"


@dataclass(frozen=True)
class Settings:
    database_url: str = "postgresql://chatnote:chatnote@localhost:5432/chatnote"
    app_name: str = "ChatNote"
    demo_establishment_name: str = "Lycée Jean Moulin"
    demo_establishment_city: str = "Poitiers"
    admin_logins: frozenset[str] = frozenset()
    demo_enabled: bool = True
    demo_accounts: tuple[DemoAccount, ...] = ()
    session_ttl_minutes: int = 480
    cookie_secure: bool = False
    cors_origins: tuple[str, ...] = ()
    login_attempts: int = 10
    login_window_seconds: int = 600
    http_timeout_seconds: float = 10.0
    secret_key: str | None = None
    media_dir: str = "media"
    data_key_file: str = "keys/data.key"
    retention_days: int = 365
    max_upload_mb: int = 10
    max_voice_seconds: int = 120
    auto_class_groups: bool = True
    pronote_watch_minutes: int = 30
    vapid_public_key: str | None = None
    vapid_private_key: str | None = None
    vapid_subject: str = "mailto:admin@chatnote.invalid"

    def demo_account(self, identifiant: str) -> DemoAccount | None:
        return next((a for a in self.demo_accounts if a.identifiant == identifiant), None)

    @property
    def push_enabled(self) -> bool:
        return bool(self.vapid_public_key and self.vapid_private_key)

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    def is_admin(self, establishment_id: str, login: str) -> bool:
        return f"{establishment_id}:{login}".lower() in self.admin_logins


def default_demo_accounts() -> tuple[DemoAccount, ...]:
    return (
        DemoAccount(
            "camille.bernard",
            os.environ.get("CHATNOTE_DEMO_STUDENT_PASSWORD", "lycee2026"),
            "eleve-camille-bernard",
        ),
        DemoAccount(
            "parent.bernard",
            os.environ.get("CHATNOTE_DEMO_PARENT_PASSWORD", "parent2026"),
            "parent-sophie-bernard",
            "parent",
        ),
        DemoAccount(
            "prof.girard",
            os.environ.get("CHATNOTE_DEMO_TEACHER_PASSWORD", "prof2026"),
            "personnel-girard",
            "professeur",
        ),
        DemoAccount(
            "admin.lycee",
            os.environ.get("CHATNOTE_DEMO_ADMIN_PASSWORD", "admin2026"),
            "admin-vie-scolaire",
            "admin",
        ),
    )


def load_settings() -> Settings:
    demo_enabled = _flag("CHATNOTE_DEMO", True)
    return Settings(
        database_url=os.environ.get("DATABASE_URL", Settings.database_url),
        app_name=os.environ.get("CHATNOTE_APP_NAME", Settings.app_name),
        demo_establishment_name=os.environ.get("CHATNOTE_DEMO_ESTABLISHMENT", Settings.demo_establishment_name),
        demo_establishment_city=os.environ.get("CHATNOTE_DEMO_CITY", Settings.demo_establishment_city),
        admin_logins=frozenset(entry.lower() for entry in _list("CHATNOTE_ADMINS")),
        demo_enabled=demo_enabled,
        demo_accounts=default_demo_accounts() if demo_enabled else (),
        session_ttl_minutes=int(os.environ.get("CHATNOTE_SESSION_TTL_MINUTES", "480")),
        cookie_secure=_flag("CHATNOTE_COOKIE_SECURE", False),
        cors_origins=tuple(_list("CHATNOTE_CORS_ORIGINS")),
        http_timeout_seconds=float(os.environ.get("CHATNOTE_HTTP_TIMEOUT", "10")),
        secret_key=os.environ.get("CHATNOTE_SECRET_KEY") or None,
        media_dir=os.environ.get("CHATNOTE_MEDIA_DIR", Settings.media_dir),
        data_key_file=os.environ.get("CHATNOTE_DATA_KEY_FILE", Settings.data_key_file),
        retention_days=int(os.environ.get("CHATNOTE_RETENTION_DAYS", "365")),
        max_upload_mb=int(os.environ.get("CHATNOTE_MAX_UPLOAD_MB", "10")),
        auto_class_groups=_flag("CHATNOTE_AUTO_CLASS_GROUPS", True),
        pronote_watch_minutes=int(os.environ.get("CHATNOTE_PRONOTE_WATCH_MINUTES", "30")),
        vapid_public_key=os.environ.get("CHATNOTE_VAPID_PUBLIC_KEY") or None,
        vapid_private_key=os.environ.get("CHATNOTE_VAPID_PRIVATE_KEY") or None,
        vapid_subject=os.environ.get("CHATNOTE_VAPID_SUBJECT") or Settings.vapid_subject,
    )
