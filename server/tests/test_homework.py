from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from tests.fakes import INSTANCE_URL, FakePronote

WEEK = {"start": "2026-11-30", "days": 7}
GROUP = "/api/conversations/terminale-g3"


def test_demo_student_gets_homework(student: TestClient) -> None:
    body = student.get("/api/devoirs", params=WEEK).json()
    assert body["source"] == "demo"
    assert (body["debut"], body["fin"]) == ("2026-11-30", "2026-12-06")
    items = body["devoirs"]
    assert items, "demo homework expected"
    assert all("2026-11-30" <= item["pourLe"] <= "2026-12-06" for item in items)
    assert [item["pourLe"] for item in items] == sorted(item["pourLe"] for item in items)
    assert items[0]["matiere"] == "Mathématiques" and items[0]["fait"] is False


def test_demo_admin_has_no_homework(admin: TestClient) -> None:
    assert admin.get("/api/devoirs", params=WEEK).json()["devoirs"] == []


def test_demo_done_flag_is_remembered(student: TestClient) -> None:
    first = student.get("/api/devoirs", params=WEEK).json()["devoirs"][0]
    assert student.post("/api/devoirs/fait", json={"id": first["id"], "fait": True}).status_code == 204
    again = student.get("/api/devoirs", params=WEEK).json()["devoirs"][0]
    assert again["id"] == first["id"] and again["fait"] is True
    student.post("/api/devoirs/fait", json={"id": first["id"], "fait": False})
    assert student.get("/api/devoirs", params=WEEK).json()["devoirs"][0]["fait"] is False


def test_demo_unknown_homework(student: TestClient) -> None:
    assert student.post("/api/devoirs/fait", json={"id": "42#abc", "fait": True}).status_code == 404


def test_range_limits(student: TestClient) -> None:
    assert student.get("/api/devoirs", params={"days": 0}).status_code == 422
    assert student.get("/api/devoirs", params={"days": 100}).status_code == 422


def _pronote_login(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login",
        json={"mode": "identifiants", "url": INSTANCE_URL, "identifiant": "jdupont", "motDePasse": "secret"},
    )
    assert response.status_code == 200


def test_pronote_homework_goes_through_upnote(client: TestClient, fake_pronote: FakePronote) -> None:
    _pronote_login(client)
    body = client.get("/api/devoirs", params=WEEK).json()
    assert body["source"] == "pronote"
    item = body["devoirs"][0]
    assert item == {
        "id": "42#abc",
        "matiere": "MATHEMATIQUES",
        "couleur": "#3e6fa6",
        "description": "Exercices 12 et 13",
        "pourLe": "2026-11-30",
        "donneLe": None,
        "fait": False,
        "difficulte": 2,
        "dureeMinutes": 30,
        "liens": [{"nom": "Cours", "url": "https://example.org/cours"}],
        "fichiers": ["fiche.pdf"],
    }


def test_pronote_mark_done(client: TestClient, fake_pronote: FakePronote) -> None:
    _pronote_login(client)
    assert client.post("/api/devoirs/fait", json={"id": "42#abc", "fait": True}).status_code == 204
    assert ("homework_done", "42#abc", True) in fake_pronote.calls


HOMEWORK = {
    "matiere": "Mathématiques",
    "couleur": "#3e6fa6",
    "description": "Exercices 12 et 13 page 54.",
    "pourLe": "2026-12-08",
    "donneLe": "2026-12-01",
    "difficulte": 2,
    "dureeMinutes": 45,
}


def test_share_homework_in_a_conversation(student: TestClient) -> None:
    response = student.post(
        f"{GROUP}/messages", json={"type": "devoir", "contenu": "Qui l'a fait ?", "devoir": HOMEWORK}
    )
    assert response.status_code == 201, response.text
    message = response.json()
    assert message["type"] == "devoir"
    assert message["donnees"] == HOMEWORK
    preview = student.get("/api/conversations").json()[0]["dernierMessage"]["contenu"]
    assert preview == "Devoir · Mathématiques pour le 08/12 — Qui l'a fait ?"


@pytest.mark.parametrize(
    "devoir",
    [
        {**HOMEWORK, "pourLe": "pas une date"},
        {**HOMEWORK, "couleur": "url(javascript:x)"},
        {**HOMEWORK, "difficulte": 9},
        {**HOMEWORK, "html": "<script>"},
        {key: value for key, value in HOMEWORK.items() if key != "pourLe"},
    ],
)
def test_invalid_homework_is_rejected(student: TestClient, devoir: dict) -> None:
    assert student.post(f"{GROUP}/messages", json={"type": "devoir", "devoir": devoir}).status_code == 422
