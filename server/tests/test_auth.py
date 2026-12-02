from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import login, restart_pronote_memory
from tests.fakes import INSTANCE_URL, QR_CODE, FakePronote


def test_config_exposes_app_and_demo(client: TestClient) -> None:
    body = client.get("/api/config").json()
    assert body["app"] == "ChatNote"
    assert body["demo"]["etablissement"]["nom"] == "Lycée Jean Moulin"
    assert {account["identifiant"]: account["role"] for account in body["demo"]["comptes"]} == {
        "camille.bernard": "eleve",
        "parent.bernard": "parent",
        "prof.girard": "professeur",
        "admin.lycee": "admin",
    }


def test_demo_login_sets_cookie_and_me_returns_user(client: TestClient) -> None:
    body = login(client, "Camille.Bernard", "lycee2026")
    assert body["provider"] == "demo"
    assert body["user"]["nom"] == "Camille Bernard"
    assert body["etablissement"]["id"] == "demo"
    assert "chatnote_session" in client.cookies
    me = client.get("/api/auth/me").json()
    assert me["user"]["id"] == "eleve-camille-bernard"
    assert me["etablissement"]["nom"] == "Lycée Jean Moulin"


def test_wrong_demo_password_is_rejected(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login", json={"mode": "demo", "identifiant": "camille.bernard", "motDePasse": "x"}
    )
    assert response.status_code == 401


def test_missing_fields_for_the_mode_are_rejected(client: TestClient) -> None:
    assert client.post("/api/auth/login", json={"mode": "qrcode", "qr": "x" * 20}).status_code == 422
    assert (
        client.post("/api/auth/login", json={"mode": "identifiants", "identifiant": "a", "motDePasse": "b"}).status_code
        == 422
    )
    response = client.post("/api/auth/login", json={"mode": "qrcode", "qr": "x" * 20, "pin": "12a4"})
    assert response.status_code == 422


def test_logout_revokes_the_session(student: TestClient) -> None:
    assert student.post("/api/auth/logout").status_code == 204
    assert student.get("/api/auth/me").status_code == 401


def test_protected_routes_need_a_session(client: TestClient) -> None:
    assert client.get("/api/conversations").status_code == 401


def test_login_is_throttled_after_repeated_failures(client: TestClient) -> None:
    for _ in range(10):
        client.post("/api/auth/login", json={"mode": "demo", "identifiant": "camille.bernard", "motDePasse": "x"})
    response = client.post(
        "/api/auth/login", json={"mode": "demo", "identifiant": "camille.bernard", "motDePasse": "lycee2026"}
    )
    assert response.status_code == 429


def test_pronote_login_creates_establishment_and_user(client: TestClient, fake_pronote: FakePronote) -> None:
    response = client.post(
        "/api/auth/login",
        json={
            "mode": "identifiants",
            "url": INSTANCE_URL + "eleve.html",
            "identifiant": "JDupont",
            "motDePasse": "secret",
        },
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["provider"] == "pronote"
    assert body["user"]["nom"] == "Jean Dupont"
    assert body["user"]["classe"] == "Seconde 2"
    assert body["etablissement"] == {
        "id": "0000000a",
        "nom": "LYCÉE DE TEST",
        "ville": None,
        "pronoteUrl": INSTANCE_URL,
    }
    assert ("login", INSTANCE_URL, "JDupont") in fake_pronote.calls


def test_pronote_admin_logins_are_scoped_to_their_establishment(client: TestClient, fake_pronote: FakePronote) -> None:
    body = client.post(
        "/api/auth/login",
        json={"mode": "identifiants", "url": INSTANCE_URL, "identifiant": "prof.admin", "motDePasse": "secret"},
    ).json()
    assert body["user"]["role"] == "admin"
    users = client.get("/api/admin/users").json()
    assert [user["nom"] for user in users] == [body["user"]["nom"]]


def test_pronote_wrong_password_is_rejected(client: TestClient, fake_pronote: FakePronote) -> None:
    response = client.post(
        "/api/auth/login",
        json={"mode": "identifiants", "url": INSTANCE_URL, "identifiant": "jdupont", "motDePasse": "nope"},
    )
    assert response.status_code == 401


def test_ent_login_uses_the_instance_cas(client: TestClient, fake_pronote: FakePronote) -> None:
    fake_pronote.cas_url = "https://ent.example.fr/cas"
    response = client.post(
        "/api/auth/login",
        json={"mode": "ent", "url": INSTANCE_URL, "identifiant": "jdupont", "motDePasse": "secret"},
    )
    assert response.status_code == 200, response.text
    assert response.json()["provider"] == "ent"
    assert ("login_ent", INSTANCE_URL + "eleve.html", "jdupont") in fake_pronote.calls


def test_qrcode_login(client: TestClient, fake_pronote: FakePronote) -> None:
    response = client.post("/api/auth/login", json={"mode": "qrcode", "qr": QR_CODE, "pin": "1234"})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["provider"] == "qrcode"
    assert body["etablissement"]["id"] == "0000000a"
    assert body["user"]["nom"] == "Jean Dupont"


def test_qrcode_with_wrong_pin_is_rejected(client: TestClient, fake_pronote: FakePronote) -> None:
    response = client.post("/api/auth/login", json={"mode": "qrcode", "qr": QR_CODE, "pin": "0000"})
    assert response.status_code == 401
    assert "PIN" in response.json()["detail"]


def test_establishments_are_isolated(client: TestClient, fake_pronote: FakePronote) -> None:
    client.post(
        "/api/auth/login",
        json={"mode": "identifiants", "url": INSTANCE_URL, "identifiant": "jdupont", "motDePasse": "secret"},
    )
    assert [c["nom"] for c in client.get("/api/conversations").json()] == ["Seconde 2"]
    assert client.get("/api/directory").json() == []
    assert client.post("/api/conversations", json={"membreId": "eleve-lea-fabre"}).status_code == 404
    assert client.get("/api/conversations/girard-maths/messages").status_code == 404


def test_pronote_timetable_goes_through_upnote(client: TestClient, fake_pronote: FakePronote) -> None:
    client.post(
        "/api/auth/login",
        json={"mode": "identifiants", "url": INSTANCE_URL, "identifiant": "jdupont", "motDePasse": "secret"},
    )
    body = client.get("/api/timetable", params={"start": "2026-11-30", "days": 5}).json()
    assert body["source"] == "pronote"
    assert len(body["jours"]) == 5
    lesson = body["jours"][0]["cours"][0]
    assert lesson["matiere"] == "Physique"
    assert lesson["annule"] is True


def test_pronote_timetable_needs_a_live_pronote_session(client: TestClient, fake_pronote: FakePronote) -> None:
    client.post(
        "/api/auth/login",
        json={"mode": "identifiants", "url": INSTANCE_URL, "identifiant": "jdupont", "motDePasse": "secret"},
    )
    restart_pronote_memory(client)
    assert client.get("/api/timetable").status_code == 409


def test_session_cookie_is_secure_behind_https(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login",
        json={"mode": "demo", "identifiant": "camille.bernard", "motDePasse": "lycee2026"},
        headers={"X-Forwarded-Proto": "https"},
    )
    assert response.status_code == 200
    assert "secure" in response.headers["set-cookie"].lower()
