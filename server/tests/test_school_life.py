from __future__ import annotations

from datetime import date

from fastapi.testclient import TestClient

from tests.conftest import login
from tests.fakes import INSTANCE_URL, FakePronote


def test_demo_school_life_and_canteen(student: TestClient) -> None:
    body = student.get("/api/vie-scolaire").json()
    assert body["source"] == "demo" and [p["id"] for p in body["periodes"]] == ["t1", "t2", "t3"]
    assert {"absences", "absencesNonJustifiees", "retards", "sanctions"} <= body["resume"].keys()
    canteen = student.get("/api/cantine", params={"jour": "2026-12-07"}).json()
    assert canteen["jours"][0]["date"] == "2026-12-07"
    assert canteen["jours"][0]["repas"][0]["plats"][0]["aliments"]


def test_school_life_is_for_students_and_parents(client: TestClient) -> None:
    login(client, "parent.bernard", "parent2026")
    assert client.get("/api/vie-scolaire", params={"enfant": "eleve-camille-bernard"}).status_code == 200
    client.post("/api/auth/logout")
    for identifiant, secret in (("prof.girard", "prof2026"), ("admin.lycee", "admin2026")):
        login(client, identifiant, secret)
        assert client.get("/api/vie-scolaire").status_code == 403
        assert client.get("/api/cantine").status_code == 403
        client.post("/api/auth/logout")


def test_pronote_school_life_goes_through_upnote(client: TestClient, fake_pronote: FakePronote) -> None:
    response = client.post(
        "/api/auth/login",
        json={"mode": "identifiants", "url": INSTANCE_URL, "identifiant": "jdupont", "motDePasse": "secret"},
    )
    assert response.status_code == 200
    body = client.get("/api/vie-scolaire").json()
    assert body["periode"] == "p1"
    assert body["resume"]["absences"] == 3 and body["resume"]["heures"] == "12h00"
    assert body["evenements"][0]["motifs"] == ["Maladie"] and body["evenements"][0]["justifie"] is False
    canteen = client.get("/api/cantine", params={"jour": "2026-12-03"}).json()
    assert canteen["jours"][0]["repas"][0]["plats"] == [
        {"nom": "Plat", "aliments": [{"nom": "Lasagnes", "labels": ["Fait maison"]}]}
    ]
    assert ("menus", date(2026, 12, 3)) in fake_pronote.calls
