from __future__ import annotations

import math
from dataclasses import asdict, dataclass
from functools import lru_cache

import requests

ANNUAIRE_URL = "https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-annuaire-education/records"
FIELDS = (
    "identifiant_de_l_etablissement,nom_etablissement,type_etablissement,nom_commune,code_postal,latitude,longitude"
)
TYPES_FILTER = 'type_etablissement in ("Collège","Lycée") and etat="OUVERT"'
PRONOTE_URL = "https://{uai}.index-education.net/pronote/"


class DirectoryUnavailable(Exception):
    pass


@dataclass(frozen=True)
class School:
    uai: str
    nom: str
    type: str
    ville: str
    codePostal: str
    latitude: float | None
    longitude: float | None
    pronoteUrl: str
    distanceKm: float | None = None

    def as_dict(self) -> dict:
        return asdict(self)


def _distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    rlat1, rlat2 = math.radians(lat1), math.radians(lat2)
    dlat, dlon = rlat2 - rlat1, math.radians(lon2 - lon1)
    a = math.sin(dlat / 2) ** 2 + math.cos(rlat1) * math.cos(rlat2) * math.sin(dlon / 2) ** 2
    return round(6371 * 2 * math.asin(math.sqrt(a)), 2)


def _to_school(raw: dict, origin: tuple[float, float] | None = None) -> School:
    uai = raw["identifiant_de_l_etablissement"]
    latitude, longitude = raw.get("latitude"), raw.get("longitude")
    distance = None
    if origin and latitude is not None and longitude is not None:
        distance = _distance_km(origin[0], origin[1], latitude, longitude)
    return School(
        uai=uai,
        nom=raw["nom_etablissement"],
        type=raw["type_etablissement"],
        ville=raw.get("nom_commune") or "",
        codePostal=raw.get("code_postal") or "",
        latitude=latitude,
        longitude=longitude,
        pronoteUrl=PRONOTE_URL.format(uai=uai.lower()),
        distanceKm=distance,
    )


def _query(params: dict, timeout: float) -> list[dict]:
    try:
        response = requests.get(ANNUAIRE_URL, params={"select": FIELDS, **params}, timeout=timeout)
        response.raise_for_status()
        return response.json().get("results", [])
    except (requests.RequestException, ValueError) as exc:
        raise DirectoryUnavailable(str(exc)) from exc


def _quote(text: str) -> str:
    return text.replace("\\", " ").replace('"', " ")


@lru_cache(maxsize=512)
def search(text: str, limit: int = 12, timeout: float = 10.0) -> tuple[School, ...]:
    terms = " ".join(text.split())
    if len(terms) < 2:
        return ()
    rows = _query(
        {"where": f'search("{_quote(terms)}") and {TYPES_FILTER}', "limit": limit},
        timeout,
    )
    return tuple(_to_school(row) for row in rows)


def nearby(
    latitude: float, longitude: float, radius_km: int = 5, limit: int = 15, timeout: float = 10.0
) -> list[School]:
    point = f"geom'POINT({longitude} {latitude})'"
    rows = _query(
        {
            "where": f"within_distance(position, {point}, {radius_km}km) and {TYPES_FILTER}",
            "order_by": f"distance(position, {point})",
            "limit": limit,
        },
        timeout,
    )
    return [_to_school(row, (latitude, longitude)) for row in rows]
