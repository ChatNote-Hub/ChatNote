from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import execute, login
from tests.fakes import INSTANCE_URL, FakePronote


def test_student_sees_demo_grades_and_averages(student: TestClient) -> None:
    body = student.get("/api/notes").json()
    assert body["source"] == "demo"
    assert [period["id"] for period in body["periodes"]] == ["t1", "t2", "t3"]
    assert body["notes"] and body["matieres"]
    assert body["moyenne"]["valeur"] is not None
    first = body["notes"][0]
    assert {"matiere", "note", "sur", "coefficient", "moyenneClasse", "min", "max"} <= first.keys()


def test_new_grades_are_flagged_after_the_first_visit(student: TestClient) -> None:
    first = student.get("/api/notes", params={"periode": "t1"}).json()
    assert first["nouvelles"] == []
    execute("DELETE FROM pronote_seen WHERE item_id = %s", first["notes"][0]["id"])
    assert student.get("/api/notes", params={"periode": "t1", "apercu": True}).json()["nouvelles"] == []
    again = student.get("/api/notes", params={"periode": "t1"}).json()
    assert again["nouvelles"] == [first["notes"][0]["id"]]


def test_parents_see_their_child_and_staff_have_no_grades(client: TestClient) -> None:
    login(client, "parent.bernard", "parent2026")
    assert client.get("/api/notes", params={"enfant": "eleve-camille-bernard"}).json()["notes"]
    assert client.get("/api/notes", params={"enfant": "eleve-lucas-martin"}).status_code == 404
    client.post("/api/auth/logout")
    login(client, "prof.girard", "prof2026")
    assert client.get("/api/notes").status_code == 403
    client.post("/api/auth/logout")
    login(client, "admin.lycee", "admin2026")
    assert client.get("/api/notes").status_code == 403


def _pronote_login(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login",
        json={"mode": "identifiants", "url": INSTANCE_URL, "identifiant": "jdupont", "motDePasse": "secret"},
    )
    assert response.status_code == 200, response.text


def test_pronote_grades_go_through_upnote(client: TestClient, fake_pronote: FakePronote) -> None:
    fake_pronote.grades = [("g1", 15.5, "Contrôle")]
    _pronote_login(client)
    body = client.get("/api/notes").json()
    assert body["source"] == "pronote" and body["periode"] == "t1"
    assert body["notes"][0]["matiere"] == "Mathematiques"
    assert body["notes"][0]["note"] == {"valeur": 15.5, "statut": None}
    assert ("grades", "t1", None) in fake_pronote.calls
