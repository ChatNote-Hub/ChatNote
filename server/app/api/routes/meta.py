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
    return {
        "etablissement": {"nom": settings.establishment_name, "ville": settings.establishment_city},
        "pronote": bool(settings.pronote_url),
        "demo": [
            {"identifiant": account.identifiant, "motDePasse": account.mot_de_passe}
            for account in settings.demo_accounts
        ],
    }
