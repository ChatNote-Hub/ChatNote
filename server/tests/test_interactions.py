from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import execute, login, query

GROUP = "/api/conversations/terminale-g3"


def _send(client: TestClient, contenu: str, **extra) -> dict:
    response = client.post(f"{GROUP}/messages", json={"contenu": contenu, **extra})
    assert response.status_code == 201, response.text
    return response.json()


def test_reply_quotes_the_original(student: TestClient) -> None:
    original = _send(student, "Qui a le cours de SES ?")
    reply = _send(student, "Moi, je te l'envoie", reponseA=original["id"])
    assert reply["reponseA"]["id"] == original["id"]
    assert reply["reponseA"]["apercu"] == "Qui a le cours de SES ?"
    thread = student.get(f"{GROUP}/messages").json()
    assert thread[-1]["reponseA"]["expediteur"] == "Camille Bernard"


def test_reply_must_target_the_same_conversation(student: TestClient) -> None:
    elsewhere = student.post("/api/conversations/girard-maths/messages", json={"contenu": "Bonjour"}).json()
    response = student.post(f"{GROUP}/messages", json={"contenu": "x", "reponseA": elsewhere["id"]})
    assert response.status_code == 404


def test_reactions_toggle_and_are_counted(student: TestClient) -> None:
    message = _send(student, "On révise mercredi ?")
    first = student.post(f"{GROUP}/messages/{message['id']}/reactions", json={"emoji": "👍"}).json()
    assert first == [{"emoji": "👍", "total": 1, "moi": True, "noms": ["Camille Bernard"]}]
    assert student.post(f"{GROUP}/messages/{message['id']}/reactions", json={"emoji": "👍"}).json() == []
    assert student.post(f"{GROUP}/messages/{message['id']}/reactions", json={"emoji": "🐍"}).status_code == 422


def test_authors_edit_recent_text_messages(student: TestClient) -> None:
    message = _send(student, "Rdv a 14h")
    edited = student.patch(f"{GROUP}/messages/{message['id']}", json={"contenu": "Rdv à 14 h"})
    assert edited.status_code == 200 and edited.json()["contenu"] == "Rdv à 14 h" and edited.json()["modifie"]
    execute("UPDATE messages SET created_at = now() - interval '1 hour' WHERE id = %s", message["id"])
    late = student.patch(f"{GROUP}/messages/{message['id']}", json={"contenu": "trop tard"})
    assert late.status_code == 409


def test_only_the_author_edits_or_deletes(client: TestClient) -> None:
    lucas_message = query("SELECT id FROM messages WHERE author_id = 'eleve-lucas-martin' LIMIT 1")[0][0]
    login(client, "camille.bernard", "lycee2026")
    assert client.patch(f"{GROUP}/messages/{lucas_message}", json={"contenu": "x"}).status_code == 403
    assert client.delete(f"{GROUP}/messages/{lucas_message}").status_code == 403
    mine = _send(client, "à supprimer")
    assert client.delete(f"{GROUP}/messages/{mine['id']}").status_code == 204
    assert all(message["id"] != mine["id"] for message in client.get(f"{GROUP}/messages").json())


def test_read_receipts_list_each_member(student: TestClient) -> None:
    receipts = student.get(f"{GROUP}/lectures").json()
    assert {entry["id"] for entry in receipts} == {"eleve-lucas-martin", "eleve-ines-tessier"}
    assert all("dernierLu" in entry for entry in receipts)


def test_mute_is_stored_and_lifted(student: TestClient) -> None:
    muted = student.put(f"{GROUP}/sourdine", json={"duree": "8h"}).json()
    assert muted["sourdine"] is not None and muted["sourdine"] != "toujours"
    assert student.put(f"{GROUP}/sourdine", json={"duree": "toujours"}).json()["sourdine"] == "toujours"
    listed = next(c for c in student.get("/api/conversations").json() if c["id"] == "terminale-g3")
    assert listed["sourdine"] == "toujours"
    assert student.put(f"{GROUP}/sourdine", json={"duree": None}).json()["sourdine"] is None


def test_search_finds_messages_in_my_conversations_only(student: TestClient) -> None:
    results = student.get("/api/recherche", params={"q": "photos du tableau"}).json()
    assert [result["conversationId"] for result in results] == ["terminale-g3"]
    assert results[0]["expediteur"] == "Lucas Martin"
    execute("INSERT INTO conversations (id, kind, nom, establishment_id) VALUES ('secret', 'group', 'Secret', 'demo')")
    execute("INSERT INTO messages (conversation_id, author_id, contenu) VALUES ('secret', NULL, 'photos du tableau')")
    assert len(student.get("/api/recherche", params={"q": "photos du tableau"}).json()) == 1
    assert student.get("/api/recherche", params={"q": "%"}).status_code == 422
    assert student.get("/api/recherche", params={"q": "%%"}).json() == []
