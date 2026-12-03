from __future__ import annotations

import os
from collections.abc import Iterator
from dataclasses import replace
from datetime import timedelta

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings, default_demo_accounts
from app.main import create_app
from app.services.pronote import PronoteRegistry
from app.services.pronote_sessions import PronoteSessions
from app.services.push import generate_vapid_keys
from tests.fakes import FakePronote

SECRET_KEY = "test-secret-key-with-at-least-32-characters"
DATABASE_URL = os.environ.get("TEST_DATABASE_URL", "postgresql://postgres:test@localhost:55432/chatnote_test")


def query(sql: str, *params: object) -> list[tuple]:
    with psycopg.connect(DATABASE_URL) as conn:
        return conn.execute(sql, params).fetchall()


def execute(sql: str, *params: object) -> None:
    with psycopg.connect(DATABASE_URL) as conn:
        conn.execute(sql, params)


def file_report(message_id: int, conversation_id: str, target_id: str) -> int:
    rows = query(
        "INSERT INTO reports (establishment_id, message_id, conversation_id, reason, target_user_id)"
        " SELECT establishment_id, %s, id, 'spam', %s FROM conversations WHERE id = %s RETURNING id",
        message_id,
        target_id,
        conversation_id,
    )
    return rows[0][0]


def restart_pronote_memory(client: TestClient) -> None:
    sessions = client.app.state.pronote
    client.app.state.pronote = PronoteSessions(PronoteRegistry(timedelta(minutes=5)), sessions.cipher)


def reset_database() -> None:
    with psycopg.connect(DATABASE_URL, autocommit=True) as conn:
        conn.execute("DROP SCHEMA public CASCADE")
        conn.execute("CREATE SCHEMA public")


@pytest.fixture
def settings(tmp_path) -> Settings:
    return Settings(
        media_dir=str(tmp_path / "media"),
        data_key_file=str(tmp_path / "keys" / "data.key"),
        database_url=DATABASE_URL,
        admin_logins=frozenset({"0000000a:prof.admin"}),
        demo_accounts=default_demo_accounts(),
        secret_key=SECRET_KEY,
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    reset_database()
    with TestClient(create_app(settings)) as test_client:
        yield test_client


def login(client: TestClient, identifiant: str, mot_de_passe: str) -> dict:
    response = client.post(
        "/api/auth/login", json={"mode": "demo", "identifiant": identifiant, "motDePasse": mot_de_passe}
    )
    assert response.status_code == 200, response.text
    return response.json()


@pytest.fixture
def student(client: TestClient) -> TestClient:
    login(client, "camille.bernard", "lycee2026")
    return client


@pytest.fixture
def admin(client: TestClient) -> TestClient:
    login(client, "admin.lycee", "admin2026")
    return client


@pytest.fixture
def fake_pronote(monkeypatch: pytest.MonkeyPatch) -> FakePronote:
    fake = FakePronote()
    fake.install(monkeypatch)
    return fake


@pytest.fixture
def push_app(settings: Settings, fake_pronote: FakePronote) -> Iterator[tuple[TestClient, list]]:
    public, private = generate_vapid_keys()
    configured = replace(settings, vapid_public_key=public, vapid_private_key=private, pronote_watch_minutes=0)
    reset_database()
    with TestClient(create_app(configured)) as client:
        sent: list = []
        client.app.state.notifier.push.send = lambda subscription, payload: (
            sent.append((subscription["user_id"], payload)) or True
        )
        yield client, sent
