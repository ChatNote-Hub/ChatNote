from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import login

GROUP = "/api/conversations/terminale-g3"


def _direct_with(client: TestClient, member: str) -> str:
    response = client.post("/api/conversations", json={"membreId": member})
    assert response.status_code == 201, response.text
    return response.json()["id"]


def test_blocking_stops_direct_messages_both_ways(client: TestClient) -> None:
    login(client, "camille.bernard", "lycee2026")
    direct = _direct_with(client, "admin-vie-scolaire")
    assert client.put("/api/blocages/admin-vie-scolaire").status_code == 204
    assert [entry["id"] for entry in client.get("/api/blocages").json()] == ["admin-vie-scolaire"]
    blocked = client.post(f"/api/conversations/{direct}/messages", json={"contenu": "coucou"})
    assert blocked.status_code == 403
    client.post("/api/auth/logout")

    login(client, "admin.lycee", "admin2026")
    assert client.post(f"/api/conversations/{direct}/messages", json={"contenu": "bonjour"}).status_code == 403
    assert client.post("/api/conversations", json={"membreId": "eleve-camille-bernard"}).status_code == 403
    client.post("/api/auth/logout")

    login(client, "camille.bernard", "lycee2026")
    assert client.delete("/api/blocages/admin-vie-scolaire").status_code == 204
    assert client.post(f"/api/conversations/{direct}/messages", json={"contenu": "pardon"}).status_code == 201


def test_messages_from_blocked_people_are_flagged_in_groups(student: TestClient) -> None:
    assert student.put("/api/blocages/eleve-lucas-martin").status_code == 204
    thread = student.get(f"{GROUP}/messages").json()
    lucas = [message for message in thread if message["auteurId"] == "eleve-lucas-martin"]
    assert lucas and all(message["auteurBloque"] for message in lucas)
    assert student.put("/api/blocages/eleve-camille-bernard").status_code == 400


def test_reports_reach_the_administration(client: TestClient) -> None:
    login(client, "camille.bernard", "lycee2026")
    lucas_message = next(m for m in client.get(f"{GROUP}/messages").json() if m["auteurId"] == "eleve-lucas-martin")
    body = {"cible": "message", "messageId": lucas_message["id"], "motif": "insultes", "details": "Pas sympa"}
    assert client.post("/api/signalements", json=body).status_code == 201
    assert client.post("/api/signalements", json=body).status_code == 201
    person = {"cible": "utilisateur", "utilisateurId": "eleve-ines-tessier", "motif": "harcelement"}
    assert client.post("/api/signalements", json=person).status_code == 201
    assert client.get("/api/admin/signalements").status_code == 403
    client.post("/api/auth/logout")

    login(client, "admin.lycee", "admin2026")
    listed = client.get("/api/admin/signalements", params={"statut": "ouvert"}).json()
    assert len(listed) == 2
    by_message = next(report for report in listed if report["message"])
    assert by_message["motif"] == "insultes" and by_message["cible"]["nom"] == "Lucas Martin"
    assert by_message["signalePar"] == "Camille Bernard" and by_message["message"]["present"]
    assert client.get("/api/admin/overview").json()["signalements"] == 2

    decided = client.patch(
        f"/api/admin/signalements/{by_message['id']}", json={"statut": "traite", "supprimerMessage": True}
    ).json()
    assert decided["statut"] == "traite" and decided["traitePar"] == "Administration"
    assert decided["message"]["present"] is False
    assert client.get("/api/admin/signalements", params={"statut": "ouvert"}).json()[0]["motif"] == "harcelement"


def test_reporting_needs_a_visible_message(student: TestClient) -> None:
    body = {"cible": "message", "messageId": 999999, "motif": "spam"}
    assert student.post("/api/signalements", json=body).status_code == 404
    mine = student.post(f"{GROUP}/messages", json={"contenu": "test"}).json()
    own = {"cible": "message", "messageId": mine["id"], "motif": "spam"}
    assert student.post("/api/signalements", json=own).status_code == 400
