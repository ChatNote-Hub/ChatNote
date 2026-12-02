from __future__ import annotations

from collections.abc import Iterator
from dataclasses import replace
from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.services.pronote_watch import PARIS, PronoteWatcher
from app.services.push import generate_vapid_keys
from tests.conftest import reset_database
from tests.fakes import FakePronote
from tests.test_grades import _pronote_login
from tests.test_mentions_push import FCM, KEYS

MORNING = datetime(2026, 12, 2, 7, 0, tzinfo=PARIS)
EVENING = datetime(2026, 12, 2, 18, 30, tzinfo=PARIS)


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


def _watcher(client: TestClient) -> PronoteWatcher:
    _pronote_login(client)
    client.post("/api/notifications", json={"endpoint": FCM, "keys": KEYS})
    state = client.app.state
    return PronoteWatcher(state.db, state.pronote, state.notifier)


def test_watcher_pushes_only_grades_published_after_the_first_check(push_app, fake_pronote: FakePronote) -> None:
    client, sent = push_app
    fake_pronote.grades = [("g1", 12.0, "Interro")]
    watcher = _watcher(client)

    assert watcher.run_once(MORNING) == 0
    assert sent == []

    fake_pronote.grades = [("g1", 12.0, "Interro"), ("g2", 17.0, "Contrôle suites")]
    assert watcher.run_once(MORNING) == 1
    assert sent[0][1] == {
        "title": "Nouvelle note en Mathematiques",
        "body": "17/20 · Contrôle suites",
        "url": "/notes",
        "tag": "notes",
    }
    assert watcher.run_once(MORNING) == 0


def test_watcher_reports_homework_lessons_and_school_life(push_app, fake_pronote: FakePronote) -> None:
    client, sent = push_app
    fake_pronote.lesson_canceled = False
    watcher = _watcher(client)
    assert watcher.run_once(MORNING) == 0

    fake_pronote.lesson_canceled = True
    fake_pronote.homework_ids = ["42#abc", "43#def"]
    fake_pronote.presence_ids = ["a1", "a2"]
    assert watcher.run_once(MORNING) == 3
    payloads = {payload["tag"]: payload for _, payload in sent}
    assert payloads["devoirs"]["title"] == "Nouveau devoir en Mathematiques"
    assert payloads["devoirs"]["body"] == "Pour mer. 2 déc. · Exercices 12 et 13"
    assert payloads["cours"] == {
        "title": "Cours annulé : Physique",
        "body": "mer. 2 déc. à 8h00 · Prof. absent",
        "url": "/emploi-du-temps",
        "tag": "cours",
    }
    assert payloads["vie_scolaire"]["title"] == "Absence enregistrée"
    assert watcher.run_once(MORNING) == 0


def test_preferences_silence_alerts(push_app, fake_pronote: FakePronote) -> None:
    client, sent = push_app
    watcher = _watcher(client)
    prefs = client.get("/api/notifications/preferences").json()
    assert prefs == {
        "pronote": True,
        "preferences": {
            "notes": True,
            "devoirs": True,
            "cours": True,
            "vie_scolaire": True,
            "rappel": True,
            "apercu": True,
        },
    }
    updated = client.put("/api/notifications/preferences", json={"devoirs": False}).json()
    assert updated["preferences"]["devoirs"] is False
    assert client.get("/api/notifications/preferences").json()["preferences"]["devoirs"] is False

    watcher.run_once(MORNING)
    fake_pronote.homework_ids = ["42#abc", "43#def"]
    assert watcher.run_once(MORNING) == 0
    assert sent == []


def test_evening_reminder_is_sent_once_for_pending_homework(push_app, fake_pronote: FakePronote) -> None:
    client, sent = push_app
    watcher = _watcher(client)
    assert watcher.run_once(MORNING) == 0
    assert watcher.run_once(EVENING) == 1
    assert sent[0][1] == {
        "title": "Devoirs pour demain",
        "body": "1 devoir à faire : Mathematiques",
        "url": "/devoirs",
        "tag": "rappel",
    }
    assert watcher.run_once(EVENING) == 0


def test_no_reminder_when_homework_is_done(push_app, fake_pronote: FakePronote) -> None:
    client, sent = push_app
    fake_pronote.homework_done = True
    watcher = _watcher(client)
    assert watcher.run_once(EVENING) == 0
    assert sent == []


def test_hidden_previews_keep_pronote_details_off_the_lock_screen(push_app, fake_pronote: FakePronote) -> None:
    client, sent = push_app
    fake_pronote.grades = [("g1", 12.0, "Interro")]
    watcher = _watcher(client)
    client.put("/api/notifications/preferences", json={"apercu": False})
    watcher.run_once(MORNING)
    fake_pronote.grades = [("g1", 12.0, "Interro"), ("g2", 17.0, "Contrôle")]
    assert watcher.run_once(MORNING) == 1
    assert sent[0][1]["title"] == "Nouvelle notification" and "17" not in sent[0][1]["body"]
