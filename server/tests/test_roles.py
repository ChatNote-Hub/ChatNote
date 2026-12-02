from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import login, query
from tests.fakes import INSTANCE_URL, FakePronote

WEEK = {"start": "2026-12-07", "days": 7}


def test_each_demo_profile_gets_its_own_features(client: TestClient) -> None:
    expected = {
        ("camille.bernard", "lycee2026"): [
            "aujourdhui",
            "messagerie",
            "emploi_du_temps",
            "devoirs",
            "notes",
            "vie_scolaire",
        ],
        ("parent.bernard", "parent2026"): [
            "aujourdhui",
            "messagerie",
            "emploi_du_temps",
            "devoirs",
            "notes",
            "vie_scolaire",
        ],
        ("prof.girard", "prof2026"): ["messagerie", "emploi_du_temps", "annonces"],
        ("admin.lycee", "admin2026"): ["administration", "messagerie", "annonces"],
    }
    for (identifiant, secret), features in expected.items():
        body = login(client, identifiant, secret)
        assert body["fonctionnalites"] == features
        client.post("/api/auth/logout")


def test_administration_has_no_timetable_or_homework(admin: TestClient) -> None:
    assert admin.get("/api/timetable", params=WEEK).status_code == 403
    assert admin.get("/api/devoirs", params=WEEK).status_code == 403


def test_teacher_has_a_timetable_but_no_homework(client: TestClient) -> None:
    login(client, "prof.girard", "prof2026")
    assert client.get("/api/timetable", params=WEEK).status_code == 200
    assert client.get("/api/devoirs", params=WEEK).status_code == 403
    assert client.get("/api/admin/users").status_code == 403


def test_parent_sees_the_child_without_marking_homework(client: TestClient) -> None:
    body = login(client, "parent.bernard", "parent2026")
    assert body["enfants"] == [{"id": "eleve-camille-bernard", "nom": "Camille Bernard", "classe": "Terminale G3"}]
    homework = client.get("/api/devoirs", params={**WEEK, "enfant": "eleve-camille-bernard"})
    assert homework.status_code == 200 and homework.json()["devoirs"]
    assert client.get("/api/timetable", params={**WEEK, "enfant": "eleve-camille-bernard"}).json()["jours"]
    assert client.get("/api/devoirs", params={**WEEK, "enfant": "eleve-lucas-martin"}).status_code == 404
    first = homework.json()["devoirs"][0]["id"]
    assert client.post("/api/devoirs/fait", json={"id": first, "fait": True}).status_code == 403


def test_parent_contacts_are_staff_and_their_children(client: TestClient) -> None:
    login(client, "parent.bernard", "parent2026")
    ids = {person["id"] for person in client.get("/api/directory").json()}
    assert "eleve-camille-bernard" in ids and "personnel-girard" in ids and "admin-vie-scolaire" in ids
    assert "eleve-lucas-martin" not in ids
    assert client.post("/api/conversations", json={"membreId": "eleve-lucas-martin"}).status_code == 403
    assert client.post("/api/conversations", json={"membreId": "personnel-girard"}).status_code == 201


def test_students_only_reach_their_own_parents(client: TestClient) -> None:
    login(client, "camille.bernard", "lycee2026")
    assert client.post("/api/conversations", json={"membreId": "parent-sophie-bernard"}).status_code == 201
    client.post("/api/auth/logout")
    client.post("/api/auth/login", json={"mode": "demo", "identifiant": "admin.lycee", "motDePasse": "admin2026"})
    client.post("/api/admin/users", json={"nom": "Marc Martin", "role": "parent", "enfants": ["eleve-lucas-martin"]})
    client.post("/api/auth/logout")
    login(client, "camille.bernard", "lycee2026")
    other = next(row[0] for row in query("SELECT id FROM users WHERE nom = 'Marc Martin'"))
    assert client.post("/api/conversations", json={"membreId": other}).status_code == 403


def test_admin_manages_parents_and_their_children(admin: TestClient) -> None:
    created = admin.post(
        "/api/admin/users", json={"nom": "Marc Martin", "role": "parent", "enfants": ["eleve-lucas-martin"]}
    ).json()
    assert created["role"] == "parent" and created["enfants"] == ["eleve-lucas-martin"]
    updated = admin.patch(
        f"/api/admin/users/{created['id']}", json={"enfants": ["eleve-lucas-martin", "eleve-ines-tessier"]}
    ).json()
    assert sorted(updated["enfants"]) == ["eleve-ines-tessier", "eleve-lucas-martin"]
    assert (
        admin.post("/api/admin/users", json={"nom": "X", "role": "parent", "enfants": ["personnel-cdi"]}).status_code
        == 400
    )


def test_admin_overview_counts_people_and_activity(admin: TestClient) -> None:
    body = admin.get("/api/admin/overview").json()
    assert body["roles"]["eleve"] == 5
    assert body["roles"]["parent"] == 1 and body["roles"]["professeur"] == 1 and body["roles"]["admin"] == 1
    assert len(body["activite"]) == 7
    assert body["groupes"] >= 1


def test_announcements_reach_the_chosen_groups(client: TestClient) -> None:
    login(client, "admin.lycee", "admin2026")
    targets = client.get("/api/annonces/cibles").json()
    assert any(target["id"] == "terminale-g3" for target in targets)
    published = client.post(
        "/api/annonces",
        json={"titre": "Conseil de classe", "contenu": "Il aura lieu jeudi à 17 h.", "groupes": ["terminale-g3"]},
    )
    assert published.status_code == 201, published.text
    body = published.json()
    assert body["titre"] == "Conseil de classe" and body["destinataires"] == 3 and body["lus"] == 0
    assert client.get("/api/annonces").json()[0]["id"] == body["id"]
    client.post("/api/auth/logout")

    login(client, "camille.bernard", "lycee2026")
    thread = client.get("/api/conversations/terminale-g3/messages").json()
    assert thread[-1]["type"] == "annonce" and thread[-1]["contenu"] == "Il aura lieu jeudi à 17 h."
    assert (
        client.post("/api/annonces", json={"titre": "x", "contenu": "y", "groupes": ["terminale-g3"]}).status_code
        == 403
    )


def test_teachers_only_announce_in_their_groups(client: TestClient) -> None:
    login(client, "prof.girard", "prof2026")
    assert client.get("/api/annonces/cibles").json() == []
    response = client.post("/api/annonces", json={"titre": "DM", "contenu": "Pour lundi", "groupes": ["terminale-g3"]})
    assert response.status_code == 403


def test_pronote_parent_space_links_the_children(client: TestClient, fake_pronote: FakePronote) -> None:
    fake_pronote.children = [("DUPONT Léo", "child-1", "Seconde 2")]
    response = client.post(
        "/api/auth/login",
        json={
            "mode": "identifiants",
            "espace": "parent",
            "url": INSTANCE_URL,
            "identifiant": "cdupont",
            "motDePasse": "secret",
        },
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["user"]["role"] == "parent"
    assert [child["nom"] for child in body["enfants"]] == ["Léo Dupont"]
    child_id = body["enfants"][0]["id"]
    client.get("/api/timetable", params={**WEEK, "enfant": child_id})
    client.get("/api/devoirs", params={**WEEK, "enfant": child_id})
    assert any(call[0] == "timetable" and call[-1] == "child-1" for call in fake_pronote.calls)
    assert any(call[0] == "homework" and call[-1] == "child-1" for call in fake_pronote.calls)


def test_one_login_gets_one_account_per_pronote_space(client: TestClient, fake_pronote: FakePronote) -> None:
    def sign_in(espace: str) -> dict:
        response = client.post(
            "/api/auth/login",
            json={
                "mode": "identifiants",
                "espace": espace,
                "url": INSTANCE_URL,
                "identifiant": "demonstration",
                "motDePasse": "secret",
            },
        )
        assert response.status_code == 200, response.text
        client.post("/api/auth/logout")
        return response.json()["user"]

    fake_pronote.children = [("DUPONT Léo", "child-1", "Seconde 2")]
    student = sign_in("eleve")
    parent = sign_in("parent")
    again = sign_in("eleve")
    assert student["role"] == "eleve" and parent["role"] == "parent"
    assert parent["id"] != student["id"] and again["id"] == student["id"] and again["role"] == "eleve"
    assert parent["nom"] == "Claire Dupont"
