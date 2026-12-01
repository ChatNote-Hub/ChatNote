from __future__ import annotations

import os
from collections.abc import Iterator

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings, default_demo_accounts
from app.main import create_app
from tests.fakes import FakePronote

DATABASE_URL = os.environ.get("TEST_DATABASE_URL", "postgresql://postgres:test@localhost:55432/chatnote_test")


def _reset_database() -> None:
    with psycopg.connect(DATABASE_URL, autocommit=True) as conn:
        conn.execute("DROP SCHEMA public CASCADE")
        conn.execute("CREATE SCHEMA public")


@pytest.fixture
def settings() -> Settings:
    return Settings(
        database_url=DATABASE_URL,
        admin_logins=frozenset({"0000000a:prof.admin"}),
        demo_accounts=default_demo_accounts(),
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    _reset_database()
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
