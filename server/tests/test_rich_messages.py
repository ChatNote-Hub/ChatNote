from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from tests.conftest import login, query

GROUP = "/api/conversations/terminale-g3"
LESSON = {
    "type": "cours",
    "debut": "2026-11-30T08:00:00",
    "fin": "2026-11-30T10:00:00",
    "matiere": "Mathématiques",
    "professeurs": ["Mme Girard"],
    "salles": ["B204"],
    "groupes": [],
    "annule": False,
    "statut": None,
    "couleur": "#3e6fa6",
    "evaluation": True,
}


def _poll(client: TestClient, **overrides) -> dict:
    poll = {"question": "On révise quand ?", "options": ["Mercredi", "Jeudi", "Samedi"], **overrides}
    response = client.post(f"{GROUP}/messages", json={"type": "sondage", "sondage": poll})
    assert response.status_code == 201, response.text
    return response.json()


def _as(client: TestClient, identifiant: str, password: str) -> TestClient:
    client.post("/api/auth/logout")
    login(client, identifiant, password)
    return client


def test_plain_messages_still_work_without_a_type(student: TestClient) -> None:
    message = student.post(f"{GROUP}/messages", json={"contenu": "Salut"}).json()
    assert message["type"] == "texte"
    assert message["donnees"] is None


def test_share_a_lesson(student: TestClient) -> None:
    response = student.post(f"{GROUP}/messages", json={"type": "cours", "contenu": "Contrôle !", "cours": LESSON})
    assert response.status_code == 201, response.text
    message = response.json()
    assert message["type"] == "cours"
    assert message["contenu"] == "Contrôle !"
    assert message["donnees"]["matiere"] == "Mathématiques"
    assert message["donnees"]["debut"] == "2026-11-30T08:00:00"
    preview = student.get("/api/conversations").json()[0]["dernierMessage"]
    assert preview["contenu"] == "Cours partagé · Mathématiques — Contrôle !"
    assert preview["type"] == "cours"


def test_share_a_timetable(student: TestClient) -> None:
    days = [{"date": "2026-11-30", "cours": [LESSON]}, {"date": "2026-12-01", "cours": []}]
    message = student.post(f"{GROUP}/messages", json={"type": "emploi_du_temps", "jours": days}).json()
    assert message["type"] == "emploi_du_temps"
    assert len(message["donnees"]["jours"]) == 2
    assert student.get("/api/conversations").json()[0]["dernierMessage"]["contenu"] == (
        "Emploi du temps partagé · 2 jours"
    )


@pytest.mark.parametrize(
    "body",
    [
        {"type": "cours", "cours": {**LESSON, "couleur": "red; x"}},
        {"type": "cours", "cours": {**LESSON, "fin": "2026-11-30T07:00:00"}},
        {"type": "cours", "cours": {**LESSON, "script": "x"}},
        {"type": "emploi_du_temps", "jours": [{"date": "2026-11-30", "cours": []}]},
        {"type": "sondage", "sondage": {"question": "Q", "options": ["a"]}},
        {"type": "sondage", "sondage": {"question": "Q", "options": ["Oui", "oui"]}},
        {"type": "sondage", "sondage": {"question": "Q", "options": ["a", "b"], "clotureA": "2020-01-01T00:00:00Z"}},
        {"type": "video", "contenu": "x"},
    ],
)
def test_invalid_rich_messages_are_rejected(student: TestClient, body: dict) -> None:
    assert student.post(f"{GROUP}/messages", json=body).status_code == 422


def test_poll_single_choice_voting(student: TestClient) -> None:
    message = _poll(student)
    poll = message["sondage"]
    assert message["type"] == "sondage"
    assert [option["label"] for option in poll["options"]] == ["Mercredi", "Jeudi", "Samedi"]
    assert poll["votants"] == 0 and poll["cloture"] is False
    first, second = poll["options"][0]["id"], poll["options"][1]["id"]

    url = f"{GROUP}/sondages/{message['id']}/vote"
    voted = student.post(url, json={"options": [first]}).json()
    assert voted["mesVotes"] == [first]
    assert voted["options"][0]["votes"] == 1
    assert voted["options"][0]["votants"] == ["Camille Bernard"]

    changed = student.post(url, json={"options": [second]}).json()
    assert changed["mesVotes"] == [second]
    assert changed["options"][0]["votes"] == 0 and changed["options"][1]["votes"] == 1

    assert student.post(url, json={"options": [first, second]}).status_code == 400
    assert student.post(url, json={"options": [999999]}).status_code == 400

    retracted = student.post(url, json={"options": []}).json()
    assert retracted["votants"] == 0 and retracted["mesVotes"] == []


def test_poll_multiple_choice(student: TestClient) -> None:
    message = _poll(student, multiple=True)
    ids = [option["id"] for option in message["sondage"]["options"]]
    voted = student.post(f"{GROUP}/sondages/{message['id']}/vote", json={"options": ids[:2]}).json()
    assert sorted(voted["mesVotes"]) == sorted(ids[:2])
    assert voted["votants"] == 1


def test_anonymous_poll_hides_voters(student: TestClient) -> None:
    message = _poll(student, anonyme=True)
    option = message["sondage"]["options"][0]["id"]
    voted = student.post(f"{GROUP}/sondages/{message['id']}/vote", json={"options": [option]}).json()
    assert voted["anonyme"] is True
    assert voted["options"][0]["votes"] == 1
    assert all(entry["votants"] is None for entry in voted["options"])
    listed = student.get(f"{GROUP}/messages").json()[-1]["sondage"]
    assert all(entry["votants"] is None for entry in listed["options"])


def test_closing_a_poll(client: TestClient) -> None:
    login(client, "camille.bernard", "lycee2026")
    message = _poll(client)
    option = message["sondage"]["options"][0]["id"]
    closed = client.post(f"{GROUP}/sondages/{message['id']}/cloture").json()
    assert closed["cloture"] is True
    assert client.post(f"{GROUP}/sondages/{message['id']}/vote", json={"options": [option]}).status_code == 409


def test_only_the_author_or_an_admin_can_close(client: TestClient) -> None:
    login(client, "camille.bernard", "lycee2026")
    direct = client.post("/api/conversations", json={"membreId": "admin-vie-scolaire"}).json()
    poll = client.post(
        f"/api/conversations/{direct['id']}/messages",
        json={"type": "sondage", "sondage": {"question": "Q", "options": ["a", "b"]}},
    ).json()
    _as(client, "admin.lycee", "admin2026")
    response = client.post(f"/api/conversations/{direct['id']}/sondages/{poll['id']}/cloture")
    assert response.status_code == 200
    assert response.json()["cloture"] is True


def test_deadline_in_the_future_is_accepted(student: TestClient) -> None:
    deadline = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
    poll = _poll(student, clotureA=deadline)["sondage"]
    assert poll["clotureA"] is not None and poll["cloture"] is False


def test_poll_refresh_endpoint(student: TestClient) -> None:
    message = _poll(student)
    polls = student.get(f"{GROUP}/sondages").json()
    assert list(polls) == [str(message["id"])]
    assert polls[str(message["id"])]["question"] == "On révise quand ?"


def test_polls_of_other_conversations_are_out_of_reach(student: TestClient) -> None:
    message = _poll(student)
    option = message["sondage"]["options"][0]["id"]
    response = student.post(f"/api/conversations/cdi/sondages/{message['id']}/vote", json={"options": [option]})
    assert response.status_code == 404


def test_poll_texts_are_only_stored_encrypted(client: TestClient) -> None:
    login(client, "camille.bernard", "lycee2026")
    message = _poll(client, anonyme=True)
    client.post(f"{GROUP}/sondages/{message['id']}/vote", json={"options": [message["sondage"]["options"][0]["id"]]})
    assert query("SELECT question FROM polls WHERE message_id = %s", message["id"]) == [("",)]
    assert {row[0] for row in query("SELECT label FROM poll_options WHERE message_id = %s", message["id"])} == {""}
    poll = client.get(f"{GROUP}/messages").json()[-1]["sondage"]
    assert poll["question"] == "On révise quand ?" and poll["options"][0]["votes"] == 1
    assert poll["options"][0]["votants"] is None
