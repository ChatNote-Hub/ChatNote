from __future__ import annotations

from dataclasses import replace

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from tests.conftest import reset_database
from tests.fakes import INSTANCE_URL, FakePronote


def _pronote_login(client: TestClient, login: str) -> dict:
    response = client.post(
        "/api/auth/login",
        json={"mode": "identifiants", "url": INSTANCE_URL, "identifiant": login, "motDePasse": "secret"},
    )
    assert response.status_code == 200, response.text
    return response.json()


def _class_groups(client: TestClient) -> list[dict]:
    return [c for c in client.get("/api/conversations").json() if c["classe"]]


def test_first_login_creates_and_joins_the_class_group(client: TestClient, fake_pronote: FakePronote) -> None:
    _pronote_login(client, "jdupont")
    groups = _class_groups(client)
    assert len(groups) == 1
    assert groups[0]["nom"] == "Seconde 2"
    assert groups[0]["classe"] == "Seconde 2"
    assert groups[0]["sousTitre"] == "Classe · 1 membre"


def test_classmates_share_the_same_group(client: TestClient, fake_pronote: FakePronote) -> None:
    first = _pronote_login(client, "jdupont")["user"]["id"]
    client.post("/api/auth/logout")
    second = _pronote_login(client, "mmartin")["user"]["id"]
    groups = _class_groups(client)
    assert len(groups) == 1
    assert sorted(groups[0]["membres"]) == sorted([first, second])


def test_logging_in_again_does_not_duplicate(client: TestClient, fake_pronote: FakePronote) -> None:
    _pronote_login(client, "jdupont")
    client.post("/api/auth/logout")
    _pronote_login(client, "jdupont")
    groups = _class_groups(client)
    assert len(groups) == 1 and len(groups[0]["membres"]) == 1


def test_changing_class_moves_the_student(client: TestClient, fake_pronote: FakePronote) -> None:
    user = _pronote_login(client, "jdupont")["user"]
    client.post("/api/auth/logout")
    fake_pronote.classe = "Première 3"
    relogged = _pronote_login(client, "jdupont")["user"]
    assert relogged["id"] == user["id"]
    assert relogged["classe"] == "Première 3"
    assert [group["nom"] for group in _class_groups(client)] == ["Première 3"]


def test_students_without_a_class_join_nothing(client: TestClient, fake_pronote: FakePronote) -> None:
    fake_pronote.classe = None
    _pronote_login(client, "jdupont")
    assert _class_groups(client) == []


def test_admins_are_not_added(client: TestClient, fake_pronote: FakePronote) -> None:
    body = _pronote_login(client, "prof.admin")
    assert body["user"]["role"] == "admin"
    assert _class_groups(client) == []


def test_class_groups_are_per_establishment(client: TestClient, fake_pronote: FakePronote) -> None:
    _pronote_login(client, "jdupont")
    other = client.post(
        "/api/auth/login",
        json={"mode": "demo", "identifiant": "camille.bernard", "motDePasse": "lycee2026"},
    ).json()
    assert other["etablissement"]["id"] == "demo"
    assert [group["nom"] for group in _class_groups(client)] == ["Terminale G3"]


def test_feature_can_be_disabled(fake_pronote: FakePronote, settings: Settings) -> None:
    reset_database()
    with TestClient(create_app(replace(settings, auto_class_groups=False))) as client:
        _pronote_login(client, "jdupont")
        assert _class_groups(client) == []


def test_admin_sees_the_class_flag(client: TestClient, fake_pronote: FakePronote) -> None:
    _pronote_login(client, "jdupont")
    client.post("/api/auth/logout")
    _pronote_login(client, "prof.admin")
    groups = client.get("/api/admin/groups").json()
    assert [(group["nom"], group["classe"]) for group in groups] == [("Seconde 2", "Seconde 2")]
