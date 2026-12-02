from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import get_settings
from app.core.config import Settings

router = APIRouter(tags=["meta"])


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/config")
def config(settings: Settings = Depends(get_settings)) -> dict:
    demo = None
    if settings.demo_enabled:
        demo = {
            "etablissement": {
                "nom": settings.demo_establishment_name,
                "ville": settings.demo_establishment_city,
            },
            "comptes": [
                {"identifiant": account.identifiant, "motDePasse": account.mot_de_passe, "role": account.role}
                for account in settings.demo_accounts
            ],
        }
    return {
        "app": settings.app_name,
        "demo": demo,
        "medias": {"maxMo": settings.max_upload_mb, "maxVocalSecondes": settings.max_voice_seconds},
        "push": {"clePublique": settings.vapid_public_key} if settings.push_enabled else None,
    }
