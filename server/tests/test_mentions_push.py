from __future__ import annotations

from collections.abc import Iterator
from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.services.push import PushGone, generate_vapid_keys
from tests.conftest import execute, login, query, reset_database
from tests.test_realtime import receive

GROUP = "/api/conversations/terminale-g3"
FCM = "https://fcm.googleapis.com/fcm/send/abc123"
KEYS = {"p256dh": "B" + "x" * 86, "auth": "a" * 22}


def _direct_with_admin(client: TestClient) -> str:
    return client.post("/api/conversations", json={"membreId": "admin-vie-scolaire"}).json()["id"]


def test_mentions_are_validated_and_exposed(student: TestClient) -> None:
    sent = student.post(
        f"{GROUP}/messages", json={"contenu": "@Lucas Martin tu as les photos ?", "mentions": ["eleve-lucas-martin"]}
    )
    assert sent.status_code == 201, sent.text
    message = sent.json()
    assert message["mentions"] == [{"id": "eleve-lucas-martin", "nom": "Lucas Martin"}]
    assert message["mentionneMoi"] is False

    stranger = student.post(f"{GROUP}/messages", json={"contenu": "@Léa", "mentions": ["eleve-lea-fabre"]})
    assert stranger.status_code == 400


def test_mention_everyone_only_in_groups(student: TestClient) -> None:
    everyone = student.post(f"{GROUP}/messages", json={"contenu": "@tous réunion", "mentionTous": True}).json()
    assert {m["id"] for m in everyone["mentions"]} == {"eleve-lucas-martin", "eleve-ines-tessier"}
    assert everyone["donnees"] == {"mentionTous": True}
    direct = _direct_with_admin(student)
    response = student.post(f"/api/conversations/{direct}/messages", json={"contenu": "@tous", "mentionTous": True})
    assert response.status_code == 400


def test_unread_mentions_are_counted(client: TestClient) -> None:
    login(client, "camille.bernard", "lycee2026")
    direct = _direct_with_admin(client)
    client.post(
        f"/api/conversations/{direct}/messages",
        json={"contenu": "@Administration bonjour", "mentions": ["admin-vie-scolaire"]},
    )
    client.post("/api/auth/logout")
    login(client, "admin.lycee", "admin2026")
    conversation = next(c for c in client.get("/api/conversations").json() if c["id"] == direct)
    assert conversation["mentionsNonLues"] == 1
    assert client.get(f"/api/conversations/{direct}/messages").json()[-1]["mentionneMoi"] is True
    client.post(f"/api/conversations/{direct}/read")
    conversation = next(c for c in client.get("/api/conversations").json() if c["id"] == direct)
    assert conversation["mentionsNonLues"] == 0


def test_push_is_disabled_without_vapid_keys(student: TestClient) -> None:
    assert student.get("/api/config").json()["push"] is None
    response = student.post("/api/notifications", json={"endpoint": FCM, "keys": KEYS})
    assert response.status_code == 503


@pytest.fixture
def push_client(settings: Settings) -> Iterator[tuple[TestClient, list]]:
    public_key, private_key = generate_vapid_keys()
    reset_database()
    sent: list = []
    with TestClient(create_app(replace(settings, vapid_public_key=public_key, vapid_private_key=private_key))) as c:
        push = c.app.state.notifier.push

        def fake_send(subscription: dict, payload: dict) -> bool:
            if subscription["endpoint"].endswith("gone"):
                raise PushGone(subscription["endpoint"])
            sent.append((subscription["user_id"], payload))
            return True

        push.send = fake_send
        yield c, sent


def test_subscription_endpoint_must_be_a_push_service(push_client) -> None:
    client, _ = push_client
    login(client, "camille.bernard", "lycee2026")
    assert client.get("/api/config").json()["push"]["clePublique"]
    for endpoint in ("http://fcm.googleapis.com/x", "https://evil.example/push", "https://169.254.169.254/latest"):
        assert client.post("/api/notifications", json={"endpoint": endpoint, "keys": KEYS}).status_code == 400
    assert client.post("/api/notifications", json={"endpoint": FCM, "keys": KEYS}).status_code == 204
    assert client.get("/api/notifications").json() == {"appareils": 1}
    assert client.post("/api/notifications/desabonnement", json={"endpoint": FCM}).status_code == 204
    assert client.get("/api/notifications").json() == {"appareils": 0}


def test_offline_members_get_a_push_but_not_the_author(push_client) -> None:
    client, sent = push_client
    login(client, "admin.lycee", "admin2026")
    client.post("/api/notifications", json={"endpoint": FCM, "keys": KEYS})
    client.post("/api/auth/logout")

    login(client, "camille.bernard", "lycee2026")
    client.post("/api/notifications", json={"endpoint": FCM + "-camille", "keys": KEYS})
    direct = _direct_with_admin(client)
    client.post(
        f"/api/conversations/{direct}/messages",
        json={"contenu": "@Administration une question", "mentions": ["admin-vie-scolaire"]},
    )
    assert [user for user, _ in sent] == ["admin-vie-scolaire"]
    payload = sent[0][1]
    assert payload["title"] == "Camille Bernard t'a mentionné·e"
    assert payload["body"] == "@Administration une question"
    assert payload["url"] == f"/messagerie/{direct}"
    assert payload["tag"] == direct


def test_online_members_are_not_pushed(push_client) -> None:
    client, sent = push_client
    login(client, "admin.lycee", "admin2026")
    client.post("/api/notifications", json={"endpoint": FCM, "keys": KEYS})
    admin = TestClient(client.app)
    admin.cookies.update(client.cookies)
    client.cookies.clear()
    login(client, "camille.bernard", "lycee2026")
    direct = _direct_with_admin(client)
    with admin.websocket_connect("/api/ws") as ws:
        receive(ws)
        client.post(f"/api/conversations/{direct}/messages", json={"contenu": "tu es là ?"})
        receive(ws)
    assert sent == []


def test_expired_subscriptions_are_removed(push_client) -> None:
    client, sent = push_client
    login(client, "admin.lycee", "admin2026")
    client.post("/api/notifications", json={"endpoint": FCM + "/gone", "keys": KEYS})
    client.post("/api/auth/logout")
    login(client, "camille.bernard", "lycee2026")
    direct = _direct_with_admin(client)
    client.post(f"/api/conversations/{direct}/messages", json={"contenu": "hello"})
    assert sent == []
    assert query("SELECT endpoint FROM push_subscriptions") == []


def test_group_push_names_the_group(push_client) -> None:
    client, sent = push_client
    login(client, "camille.bernard", "lycee2026")
    client.post("/api/notifications", json={"endpoint": FCM, "keys": KEYS})
    execute("UPDATE push_subscriptions SET user_id = 'eleve-lucas-martin'")
    client.post(f"{GROUP}/messages", json={"contenu": "Qui a le cours de SES ?"})
    badge = sent[0][1].pop("badge")
    assert (
        badge
        == query(
            "SELECT COUNT(*) AS n FROM conversation_members cm JOIN messages m"
            " ON m.conversation_id = cm.conversation_id AND m.id > cm.last_read_id"
            " WHERE cm.user_id = 'eleve-lucas-martin' AND m.author_id IS DISTINCT FROM cm.user_id"
        )[0][0]
    )
    assert badge >= 1
    assert sent == [
        (
            "eleve-lucas-martin",
            {
                "title": "Terminale G3",
                "body": "Camille : Qui a le cours de SES ?",
                "url": "/messagerie/terminale-g3",
                "tag": "terminale-g3",
                "conversationId": "terminale-g3",
            },
        )
    ]


def test_muted_members_only_get_mentions(push_client) -> None:
    client, sent = push_client
    login(client, "camille.bernard", "lycee2026")
    client.post("/api/notifications", json={"endpoint": FCM, "keys": KEYS})
    execute("UPDATE push_subscriptions SET user_id = 'eleve-lucas-martin'")
    execute(
        "UPDATE conversation_members SET muted_until = now() + interval '1 hour'"
        " WHERE conversation_id = 'terminale-g3' AND user_id = 'eleve-lucas-martin'"
    )
    client.post(f"{GROUP}/messages", json={"contenu": "Rien d'urgent"})
    assert sent == []
    client.post(f"{GROUP}/messages", json={"contenu": "@Lucas tu viens ?", "mentions": ["eleve-lucas-martin"]})
    assert [user for user, _ in sent] == ["eleve-lucas-martin"]


def test_people_who_blocked_the_author_get_no_push(push_client) -> None:
    client, sent = push_client
    login(client, "camille.bernard", "lycee2026")
    client.post("/api/notifications", json={"endpoint": FCM, "keys": KEYS})
    execute("UPDATE push_subscriptions SET user_id = 'eleve-lucas-martin'")
    execute("INSERT INTO blocks (blocker_id, blocked_id) VALUES ('eleve-lucas-martin', 'eleve-camille-bernard')")
    client.post(f"{GROUP}/messages", json={"contenu": "Tu as les photos ?"})
    assert sent == []
