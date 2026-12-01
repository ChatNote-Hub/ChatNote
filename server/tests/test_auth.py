from __future__ import annotations

from datetime import datetime, timedelta

import pytest
import upnote
from fastapi.testclient import TestClient

from app.services import pronote
from tests.conftest import login


def test_config_exposes_establishment_and_demo_accounts(client: TestClient) -> None:
    body = client.get("/api/config").json()
    assert body["etablissement"]["nom"] == "Lycée Jean Moulin"
    assert body["pronote"] is True
    assert {account["identifiant"] for account in body["demo"]} == {"camille.bernard", "admin.lycee"}


def test_demo_login_sets_cookie_and_me_returns_user(client: TestClient) -> None:
    body = login(client, "Camille.Bernard", "lycee2026")
    assert body["provider"] == "demo"
    assert body["user"]["nom"] == "Camille Bernard"
    assert "chatnote_session" in client.cookies
    assert client.get("/api/auth/me").json()["user"]["id"] == "eleve-camille-bernard"


def test_wrong_demo_password_is_rejected(client: TestClient) -> None:
    response = client.post("/api/auth/login", json={"identifiant": "camille.bernard", "motDePasse": "x"})
    assert response.status_code == 401


def test_logout_revokes_the_session(student: TestClient) -> None:
    assert student.post("/api/auth/logout").status_code == 204
    assert student.get("/api/auth/me").status_code == 401


def test_protected_routes_need_a_session(client: TestClient) -> None:
    assert client.get("/api/conversations").status_code == 401


def test_login_is_throttled_after_repeated_failures(client: TestClient) -> None:
    for _ in range(10):
        client.post("/api/auth/login", json={"identifiant": "camille.bernard", "motDePasse": "x"})
    response = client.post("/api/auth/login", json={"identifiant": "camille.bernard", "motDePasse": "lycee2026"})
    assert response.status_code == 429


@pytest.fixture
def fake_pronote(monkeypatch: pytest.MonkeyPatch) -> list[tuple]:
    calls: list[tuple] = []

    def fake_login(url: str, username: str, password: str, workspace_type: int) -> object:
        calls.append(("login", url, username))
        if password != "secret":
            raise upnote.UpNoteError("Unable to retrieve the final AES key. Credentials are probably incorrect.")
        return object()

    def fake_user(session: object) -> upnote.User:
        return upnote.User(
            full_name="DUPONT Jean",
            resource=upnote.Resource(kind=4, id="abc"),
            raw={"ressource": {"classeDEleve": {"label": "Seconde 2"}}},
        )

    def fake_timetable(session: object, resource: upnote.Resource, *, start: datetime, end: datetime) -> list:
        calls.append(("timetable", start, end))
        return [
            upnote.Lesson(
                start=start.replace(hour=8),
                end=start.replace(hour=9),
                subject="Physique",
                teachers=["M. Curie"],
                staff=[],
                rooms=["L1"],
                groups=[],
                canceled=True,
                status="Prof. absent",
            )
        ]

    monkeypatch.setattr(pronote.upnote, "login", fake_login)
    monkeypatch.setattr(pronote.upnote, "get_user", fake_user)
    monkeypatch.setattr(pronote.upnote, "get_timetable", fake_timetable)
    return calls


def test_pronote_login_creates_the_user(client: TestClient, fake_pronote: list[tuple]) -> None:
    body = login(client, "jdupont", "secret")
    assert body["provider"] == "pronote"
    assert body["user"]["nom"] == "Jean Dupont"
    assert body["user"]["classe"] == "Seconde 2"
    assert body["user"]["role"] == "eleve"
    assert fake_pronote[0] == ("login", "https://pronote.example.fr/pronote/eleve.html", "jdupont")


def test_pronote_admin_logins_get_the_admin_role(client: TestClient, fake_pronote: list[tuple]) -> None:
    assert login(client, "prof.admin", "secret")["user"]["role"] == "admin"


def test_pronote_wrong_password_is_rejected(client: TestClient, fake_pronote: list[tuple]) -> None:
    response = client.post("/api/auth/login", json={"identifiant": "jdupont", "motDePasse": "nope"})
    assert response.status_code == 401


def test_pronote_timetable_goes_through_upnote(client: TestClient, fake_pronote: list[tuple]) -> None:
    login(client, "jdupont", "secret")
    body = client.get("/api/timetable", params={"start": "2026-11-30", "days": 5}).json()
    assert body["source"] == "pronote"
    assert len(body["jours"]) == 5
    lesson = body["jours"][0]["cours"][0]
    assert lesson["matiere"] == "Physique"
    assert lesson["annule"] is True
    assert fake_pronote[-1][0] == "timetable"


def test_pronote_timetable_needs_a_live_pronote_session(
    client: TestClient, fake_pronote: list[tuple]
) -> None:
    login(client, "jdupont", "secret")
    client.app.state.pronote = pronote.PronoteRegistry(timedelta(minutes=5))
    assert client.get("/api/timetable").status_code == 409
