from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.services import schools
from tests.fakes import INSTANCE_URL, FakePronote

ANNUAIRE_ROW = {
    "identifiant_de_l_etablissement": "0860034V",
    "nom_etablissement": "Lycée Victor Hugo",
    "type_etablissement": "Lycée",
    "nom_commune": "Poitiers",
    "code_postal": "86034",
    "latitude": 46.5805,
    "longitude": 0.3377,
}


@pytest.fixture
def annuaire(monkeypatch: pytest.MonkeyPatch) -> list[dict]:
    calls: list[dict] = []
    schools.search.cache_clear()

    def fake_query(params: dict, timeout: float) -> list[dict]:
        calls.append(params)
        return [ANNUAIRE_ROW]

    monkeypatch.setattr(schools, "_query", fake_query)
    return calls


def test_search_uses_the_national_directory(client: TestClient, annuaire: list[dict]) -> None:
    results = client.get("/api/establishments/search", params={"q": "victor hugo"}).json()
    assert results == [
        {
            "uai": "0860034V",
            "nom": "Lycée Victor Hugo",
            "type": "Lycée",
            "ville": "Poitiers",
            "codePostal": "86034",
            "latitude": 46.5805,
            "longitude": 0.3377,
            "pronoteUrl": "https://0860034v.index-education.net/pronote/",
            "distanceKm": None,
        }
    ]
    assert 'search("victor hugo")' in annuaire[0]["where"]
    assert 'type_etablissement in ("Collège","Lycée")' in annuaire[0]["where"]


def test_search_requires_two_characters(client: TestClient) -> None:
    assert client.get("/api/establishments/search", params={"q": "a"}).status_code == 422


def test_search_escapes_quotes(client: TestClient, annuaire: list[dict]) -> None:
    client.get("/api/establishments/search", params={"q": 'saint "x'})
    assert '"x' not in annuaire[0]["where"].split("search(")[1].split(")")[0][1:-1]


def test_nearby_prefers_pronote_geolocation(
    client: TestClient, fake_pronote: FakePronote, annuaire: list[dict]
) -> None:
    results = client.get("/api/establishments/nearby", params={"lat": 46.58, "lon": 0.34}).json()
    assert results[0]["pronoteUrl"] == INSTANCE_URL
    assert results[0]["uai"] == "0000000A"
    assert results[0]["distanceKm"] == 0.12
    assert annuaire == []


def test_nearby_falls_back_to_the_directory(
    client: TestClient, fake_pronote: FakePronote, annuaire: list[dict]
) -> None:
    fake_pronote.reachable = False
    results = client.get("/api/establishments/nearby", params={"lat": 46.58, "lon": 0.34}).json()
    assert results[0]["uai"] == "0860034V"
    assert results[0]["distanceKm"] is not None
    assert "within_distance" in annuaire[0]["where"]


def test_resolve_detects_name_version_and_methods(client: TestClient, fake_pronote: FakePronote) -> None:
    body = client.post("/api/establishments/resolve", json={"url": INSTANCE_URL + "eleve.html"}).json()
    assert body == {
        "id": "0000000a",
        "url": INSTANCE_URL,
        "nom": "LYCÉE DE TEST",
        "version": "2026.2.7",
        "ent": {"actif": False, "url": None},
        "espaces": ["eleve"],
        "methodes": ["identifiants", "qrcode"],
    }


def test_resolve_with_ent(client: TestClient, fake_pronote: FakePronote) -> None:
    fake_pronote.cas_url = "https://ent.example.fr/cas"
    body = client.post("/api/establishments/resolve", json={"url": INSTANCE_URL}).json()
    assert body["ent"] == {"actif": True, "url": "https://ent.example.fr/cas"}
    assert body["methodes"] == ["ent", "qrcode"]


def test_resolve_unreachable(client: TestClient, fake_pronote: FakePronote) -> None:
    fake_pronote.reachable = False
    assert client.post("/api/establishments/resolve", json={"url": INSTANCE_URL}).status_code == 502


def test_the_official_pronote_demo_never_merges_with_the_local_demo() -> None:
    from app.repositories.establishments import id_for_url

    assert id_for_url("https://demo.index-education.net/pronote/") == "pronote-demo"
    assert id_for_url("https://0160004t.index-education.net/pronote/") == "0160004t"


def test_pronote_subject_names_are_readable() -> None:
    from app.services.pronote import display_subject

    assert display_subject("HISTOIRE-GÉOGRAPHIE") == "Histoire-géographie"
    assert display_subject("ANGLAIS LV1") == "Anglais LV1"
    assert display_subject("SES") == "SES"
    assert display_subject("MATHÉMATIQUES > Écrit") == "Mathématiques > Écrit"
    assert display_subject("Philosophie") == "Philosophie"


def test_resolve_reports_a_missing_pronote_as_not_found(client: TestClient, fake_pronote: FakePronote) -> None:
    fake_pronote.dns_missing = True
    response = client.post("/api/establishments/resolve", json={"url": "https://0160047p.index-education.net/pronote/"})
    assert response.status_code == 404
