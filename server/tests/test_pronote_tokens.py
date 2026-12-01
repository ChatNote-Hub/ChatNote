from __future__ import annotations

from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.crypto import DecryptionError, TokenCipher
from app.main import create_app
from tests.conftest import SECRET_KEY, execute, query, reset_database, restart_pronote_memory
from tests.fakes import INSTANCE_URL, QR_CODE, FakePronote

WEEK = {"start": "2026-11-30", "days": 5}


def _qr_login(client: TestClient) -> dict:
    response = client.post("/api/auth/login", json={"mode": "qrcode", "qr": QR_CODE, "pin": "1234"})
    assert response.status_code == 200, response.text
    return response.json()


def _stored() -> list[tuple]:
    return query("SELECT user_id, pronote_url, username, device_uuid, token_encrypted FROM pronote_credentials")


def test_cipher_round_trip_and_wrong_key() -> None:
    cipher = TokenCipher(SECRET_KEY)
    encrypted = cipher.encrypt("TOKEN-1")
    assert encrypted != "TOKEN-1"
    assert cipher.decrypt(encrypted) == "TOKEN-1"
    with pytest.raises(DecryptionError):
        TokenCipher("another-secret-key-with-32-characters!!").decrypt(encrypted)
    with pytest.raises(ValueError):
        TokenCipher("too-short")


def test_qrcode_login_stores_the_token_encrypted(client: TestClient, fake_pronote: FakePronote) -> None:
    user_id = _qr_login(client)["user"]["id"]
    rows = _stored()
    assert len(rows) == 1
    stored_user, url, username, device, encrypted = rows[0]
    assert (stored_user, url, username) == (user_id, INSTANCE_URL + "mobile.eleve.html", "jdupont")
    assert device
    assert "TOKEN-1" not in encrypted
    assert TokenCipher(SECRET_KEY).decrypt(encrypted) == "TOKEN-1"


def test_password_logins_store_nothing(client: TestClient, fake_pronote: FakePronote) -> None:
    client.post(
        "/api/auth/login",
        json={"mode": "identifiants", "url": INSTANCE_URL, "identifiant": "jdupont", "motDePasse": "secret"},
    )
    assert _stored() == []


def test_timetable_reconnects_with_the_stored_token_after_a_restart(
    client: TestClient, fake_pronote: FakePronote
) -> None:
    _qr_login(client)
    device = _stored()[0][3]
    restart_pronote_memory(client)

    response = client.get("/api/timetable", params=WEEK)
    assert response.status_code == 200, response.text
    assert response.json()["source"] == "pronote"
    assert ("login_token", "jdupont", "TOKEN-1", device) in fake_pronote.calls

    assert TokenCipher(SECRET_KEY).decrypt(_stored()[0][4]) == "TOKEN-2"
    client.get("/api/timetable", params=WEEK)
    assert [call for call in fake_pronote.calls if call[0] == "login_token"] == [
        ("login_token", "jdupont", "TOKEN-1", device)
    ]


def test_revoked_token_is_deleted(client: TestClient, fake_pronote: FakePronote) -> None:
    _qr_login(client)
    fake_pronote.current_token = "TOKEN-99"
    restart_pronote_memory(client)
    assert client.get("/api/timetable", params=WEEK).status_code == 409
    assert _stored() == []


def test_unreachable_pronote_keeps_the_token(client: TestClient, fake_pronote: FakePronote) -> None:
    _qr_login(client)
    fake_pronote.reachable = False
    restart_pronote_memory(client)
    assert client.get("/api/timetable", params=WEEK).status_code == 502
    assert TokenCipher(SECRET_KEY).decrypt(_stored()[0][4]) == "TOKEN-1"


def test_logout_deletes_the_token(client: TestClient, fake_pronote: FakePronote) -> None:
    _qr_login(client)
    assert client.post("/api/auth/logout").status_code == 204
    assert _stored() == []


def test_unreadable_token_is_dropped(client: TestClient, fake_pronote: FakePronote) -> None:
    _qr_login(client)
    execute("UPDATE pronote_credentials SET token_encrypted = 'garbage'")
    restart_pronote_memory(client)
    assert client.get("/api/timetable", params=WEEK).status_code == 409
    assert _stored() == []


def test_without_secret_key_nothing_is_stored(fake_pronote: FakePronote, settings: Settings) -> None:
    reset_database()
    with TestClient(create_app(replace(settings, secret_key=None))) as client:
        _qr_login(client)
        assert _stored() == []
        restart_pronote_memory(client)
        assert client.get("/api/timetable", params=WEEK).status_code == 409
