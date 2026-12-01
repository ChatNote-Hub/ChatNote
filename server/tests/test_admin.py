from __future__ import annotations

from fastapi.testclient import TestClient


def test_students_cannot_reach_admin_routes(student: TestClient) -> None:
    assert student.get("/api/admin/users").status_code == 403


def test_user_crud(admin: TestClient) -> None:
    created = admin.post(
        "/api/admin/users", json={"nom": "Hugo Lambert", "classe": "Seconde 4", "identifiant": "H.Lambert"}
    )
    assert created.status_code == 201
    user = created.json()
    assert user["identifiant"] == "h.lambert"
    assert user["detail"] == "Seconde 4"

    duplicate = admin.post("/api/admin/users", json={"nom": "Autre", "identifiant": "h.lambert"})
    assert duplicate.status_code == 409

    renamed = admin.patch(f"/api/admin/users/{user['id']}", json={"nom": "Hugo Lambert-Roy"})
    assert renamed.json()["nom"] == "Hugo Lambert-Roy"
    assert renamed.json()["classe"] == "Seconde 4"

    assert admin.delete(f"/api/admin/users/{user['id']}").status_code == 204
    assert admin.delete(f"/api/admin/users/{user['id']}").status_code == 404


def test_admin_cannot_delete_or_demote_self(admin: TestClient) -> None:
    assert admin.delete("/api/admin/users/admin-vie-scolaire").status_code == 400
    response = admin.patch("/api/admin/users/admin-vie-scolaire", json={"role": "eleve"})
    assert response.status_code == 400


def test_deleting_a_user_drops_their_direct_conversations(admin: TestClient) -> None:
    admin.delete("/api/admin/users/personnel-cdi")
    ids = {c["id"] for c in admin.get("/api/admin/conversations").json()}
    assert "cdi" not in ids


def test_group_crud(admin: TestClient) -> None:
    created = admin.post(
        "/api/admin/groups", json={"nom": "Première G1", "membres": ["eleve-nolan-perrot", "eleve-lea-fabre"]}
    )
    assert created.status_code == 201
    group = created.json()
    assert sorted(group["membres"]) == ["eleve-lea-fabre", "eleve-nolan-perrot"]

    updated = admin.patch(f"/api/admin/groups/{group['id']}", json={"nom": "1re G1", "membres": ["eleve-lea-fabre"]})
    assert updated.json() == {"id": group["id"], "nom": "1re G1", "membres": ["eleve-lea-fabre"], "classe": None}

    unknown = admin.post("/api/admin/groups", json={"nom": "X", "membres": ["nobody"]})
    assert unknown.status_code == 400

    assert admin.delete(f"/api/admin/groups/{group['id']}").status_code == 204
    assert admin.delete("/api/admin/groups/girard-maths").status_code == 404


def test_moderation(admin: TestClient) -> None:
    conversations = admin.get("/api/admin/conversations").json()
    girard = next(c for c in conversations if c["id"] == "girard-maths")
    assert girard["nom"] == "Camille Bernard ↔ Mme Girard"
    assert girard["nombreMessages"] == 3

    thread = admin.get("/api/admin/conversations/girard-maths/messages").json()
    assert thread[1]["expediteur"] == "Camille Bernard"
    assert admin.delete(f"/api/admin/messages/{thread[1]['id']}").status_code == 204
    assert len(admin.get("/api/admin/conversations/girard-maths/messages").json()) == 2
