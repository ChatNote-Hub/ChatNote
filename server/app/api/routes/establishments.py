from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import get_settings
from app.api.schemas import ResolveIn
from app.core.config import Settings
from app.repositories.establishments import id_for_url
from app.services import pronote, schools
from app.services.pronote import NotPronote, PronoteUnavailable

router = APIRouter(prefix="/establishments", tags=["establishments"])

GEOLOCATION_TIMEOUT = 4.0
DIRECTORY_DOWN = "L'annuaire des établissements est indisponible pour le moment."


def _from_geolocation(instance) -> dict:
    return {
        "uai": id_for_url(instance.url).upper(),
        "nom": instance.name,
        "type": "",
        "ville": "",
        "codePostal": instance.postal_code,
        "latitude": instance.latitude,
        "longitude": instance.longitude,
        "pronoteUrl": instance.url,
        "distanceKm": round(instance.distance_m / 1000, 2),
    }


@router.get("/search")
def search(q: str = Query(min_length=2, max_length=80), settings: Settings = Depends(get_settings)) -> list[dict]:
    try:
        return [school.as_dict() for school in schools.search(q, timeout=settings.http_timeout_seconds)]
    except schools.DirectoryUnavailable as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, DIRECTORY_DOWN) from exc


@router.get("/nearby")
def nearby(
    lat: float = Query(ge=-90, le=90),
    lon: float = Query(ge=-180, le=180),
    settings: Settings = Depends(get_settings),
) -> list[dict]:
    try:
        found = pronote.nearby(lat, lon, min(GEOLOCATION_TIMEOUT, settings.http_timeout_seconds))
        if found:
            return [_from_geolocation(instance) for instance in found[:20]]
    except PronoteUnavailable:
        pass
    try:
        return [school.as_dict() for school in schools.nearby(lat, lon, timeout=settings.http_timeout_seconds)]
    except schools.DirectoryUnavailable as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, DIRECTORY_DOWN) from exc


@router.post("/resolve")
def resolve(body: ResolveIn) -> dict:
    try:
        info = pronote.resolve(body.url)
    except NotPronote as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, str(exc)) from exc
    except PronoteUnavailable as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(exc)) from exc
    return {"id": id_for_url(info.url), **info.as_dict()}
