from __future__ import annotations

import queue
import threading
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from tests.conftest import file_report, login

GROUP = "/api/conversations/terminale-g3"
TIMEOUT = 5


def receive(ws, timeout: float = TIMEOUT) -> dict:
    box: queue.Queue = queue.Queue()
    threading.Thread(target=lambda: box.put(ws.receive_json()), daemon=True).start()
    try:
        return box.get(timeout=timeout)
    except queue.Empty as exc:
        raise AssertionError("no websocket event received") from exc


def receive_until(ws, event_type: str) -> dict:
    for _ in range(10):
        event = receive(ws)
        if event["type"] == event_type:
            return event
    raise AssertionError(f"no {event_type} event")


@pytest.fixture
def other(client: TestClient) -> Iterator[TestClient]:
    second = TestClient(client.app)
    login(second, "admin.lycee", "admin2026")
    yield second
    second.close()


def test_websocket_requires_a_session(client: TestClient) -> None:
    with pytest.raises(WebSocketDisconnect) as closed, client.websocket_connect("/api/ws") as ws:
        ws.receive_json()
    assert closed.value.code == 4401


def test_websocket_rejects_foreign_origins(student: TestClient) -> None:
    with (
        pytest.raises(WebSocketDisconnect) as closed,
        student.websocket_connect("/api/ws", headers={"origin": "https://evil.example"}) as ws,
    ):
        ws.receive_json()
    assert closed.value.code == 4403


def test_new_message_is_pushed_to_members(student: TestClient) -> None:
    with student.websocket_connect("/api/ws") as ws:
        assert receive(ws) == {"type": "ready"}
        message = student.post(f"{GROUP}/messages", json={"contenu": "Hello"}).json()
        event = receive_until(ws, "message")
        assert event == {"type": "message", "conversationId": "terminale-g3", "messageId": message["id"]}
        assert "contenu" not in event


def test_ping_pong(student: TestClient) -> None:
    with student.websocket_connect("/api/ws") as ws:
        receive(ws)
        ws.send_json({"type": "ping"})
        assert receive(ws) == {"type": "pong"}


def test_poll_and_read_events(student: TestClient) -> None:
    poll = student.post(
        f"{GROUP}/messages", json={"type": "sondage", "sondage": {"question": "Q", "options": ["a", "b"]}}
    ).json()
    with student.websocket_connect("/api/ws") as ws:
        receive(ws)
        option = poll["sondage"]["options"][0]["id"]
        student.post(f"{GROUP}/sondages/{poll['id']}/vote", json={"options": [option]})
        assert receive_until(ws, "poll")["messageId"] == poll["id"]
        student.post(f"{GROUP}/read")
        assert receive_until(ws, "read")["conversationId"] == "terminale-g3"


def test_typing_is_relayed_to_other_members_only(student: TestClient, other: TestClient) -> None:
    direct = student.post("/api/conversations", json={"membreId": "admin-vie-scolaire"}).json()
    with other.websocket_connect("/api/ws") as admin_ws, student.websocket_connect("/api/ws") as student_ws:
        receive(admin_ws)
        receive(student_ws)
        student_ws.send_json({"type": "typing", "conversationId": direct["id"]})
        event = receive_until(admin_ws, "typing")
        assert event["conversationId"] == direct["id"]
        assert event["user"] == {"id": "eleve-camille-bernard", "nom": "Camille Bernard"}

        student_ws.send_json({"type": "typing", "conversationId": "terminale-g3"})
        student_ws.send_json({"type": "ping"})
        assert receive(student_ws) == {"type": "pong"}


def test_new_direct_conversation_notifies_both_sides(student: TestClient, other: TestClient) -> None:
    with other.websocket_connect("/api/ws") as admin_ws:
        receive(admin_ws)
        student.post("/api/conversations", json={"membreId": "admin-vie-scolaire"})
        assert receive_until(admin_ws, "conversations") == {"type": "conversations"}


def test_moderation_deletion_is_broadcast(student: TestClient, other: TestClient) -> None:
    message = student.post(f"{GROUP}/messages", json={"contenu": "à supprimer"}).json()
    report_id = file_report(message["id"], "terminale-g3", "eleve-camille-bernard")
    with student.websocket_connect("/api/ws") as ws:
        receive(ws)
        decision = {"statut": "traite", "supprimerMessage": True}
        assert other.patch(f"/api/admin/signalements/{report_id}", json=decision).status_code == 200
        event = receive_until(ws, "message_deleted")
        assert event["messageId"] == message["id"]
