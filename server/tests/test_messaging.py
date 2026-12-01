from __future__ import annotations

from fastapi.testclient import TestClient


def _conversation(client: TestClient, conversation_id: str) -> dict:
    return next(c for c in client.get("/api/conversations").json() if c["id"] == conversation_id)


def test_student_sees_seeded_conversations_newest_first(student: TestClient) -> None:
    conversations = student.get("/api/conversations").json()
    assert [c["id"] for c in conversations] == ["terminale-g3", "girard-maths", "vie-scolaire", "cdi"]
    girard = conversations[1]
    assert girard["nom"] == "Mme Girard"
    assert girard["sousTitre"] == "Professeure de mathématiques"
    assert conversations[0]["sousTitre"] == "Classe · 3 membres"
    assert conversations[0]["classe"] == "Terminale G3"


def test_unread_counts_and_mark_read(student: TestClient) -> None:
    assert _conversation(student, "terminale-g3")["nonLus"] == 2
    assert _conversation(student, "cdi")["nonLus"] == 0
    assert student.post("/api/conversations/terminale-g3/read").status_code == 204
    assert _conversation(student, "terminale-g3")["nonLus"] == 0


def test_messages_are_seen_from_the_viewer_side(student: TestClient) -> None:
    thread = student.get("/api/conversations/girard-maths/messages").json()
    assert [m["auteur"] for m in thread] == ["correspondant", "moi", "correspondant"]
    assert all(m["expediteur"] is None for m in thread)
    group = student.get("/api/conversations/terminale-g3/messages").json()
    assert group[0]["expediteur"] == "Lucas Martin"


def test_send_message_and_poll_with_after(student: TestClient) -> None:
    thread = student.get("/api/conversations/cdi/messages").json()
    sent = student.post("/api/conversations/cdi/messages", json={"contenu": "  Merci !  "})
    assert sent.status_code == 201
    assert sent.json()["contenu"] == "Merci !"
    assert sent.json()["auteur"] == "moi"
    newer = student.get("/api/conversations/cdi/messages", params={"after": thread[-1]["id"]}).json()
    assert [m["contenu"] for m in newer] == ["Merci !"]
    assert student.get("/api/conversations").json()[0]["id"] == "cdi"


def test_empty_message_is_rejected(student: TestClient) -> None:
    assert student.post("/api/conversations/cdi/messages", json={"contenu": "   "}).status_code == 422


def test_non_members_cannot_read_a_conversation(admin: TestClient) -> None:
    assert admin.get("/api/conversations/girard-maths/messages").status_code == 404


def test_open_direct_conversation_is_idempotent(student: TestClient) -> None:
    first = student.post("/api/conversations", json={"membreId": "eleve-lea-fabre"})
    assert first.status_code == 201
    assert first.json()["nom"] == "Léa Fabre"
    again = student.post("/api/conversations", json={"membreId": "eleve-lea-fabre"})
    assert again.json()["id"] == first.json()["id"]
    existing = student.post("/api/conversations", json={"membreId": "personnel-girard"})
    assert existing.json()["id"] == "girard-maths"


def test_directory_lists_everyone_but_me(student: TestClient) -> None:
    ids = {user["id"] for user in student.get("/api/directory").json()}
    assert "eleve-camille-bernard" not in ids
    assert "personnel-girard" in ids


def test_demo_timetable_for_students(student: TestClient) -> None:
    body = student.get("/api/timetable", params={"start": "2026-11-30"}).json()
    assert body["source"] == "demo"
    assert body["jours"][0]["date"] == "2026-11-30"
    assert body["jours"][0]["cours"][0]["matiere"] == "Mathématiques"
    assert any(c["annule"] for c in body["jours"][3]["cours"])
