from __future__ import annotations

import base64
import json
import os
from collections.abc import Iterator

import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient

from tests.conftest import login, query
from tests.test_mentions_push import FCM, KEYS

DIRECT = "/api/conversations/girard-maths"
GROUP = "/api/conversations/terminale-g3"
CAMILLE = "eleve-camille-bernard"
GIRARD = "personnel-girard"


def _b64(data: bytes) -> str:
    return base64.b64encode(data).decode()


def _identity() -> dict:
    private = ec.generate_private_key(ec.SECP256R1())
    public = private.public_key().public_bytes(
        serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo
    )
    backup = {
        "sel": _b64(os.urandom(16)),
        "iterations": 600_000,
        "iv": _b64(os.urandom(12)),
        "donnees": _b64(os.urandom(150)),
    }
    return {"clePublique": _b64(public), "sauvegarde": backup}


def _envelope(versions: dict[str, int]) -> dict:
    return {"v": 1, "iv": _b64(os.urandom(12)), "donnees": _b64(os.urandom(64)), "cles": versions}


@pytest.fixture
def teacher(client: TestClient) -> Iterator[TestClient]:
    second = TestClient(client.app)
    login(second, "prof.girard", "prof2026")
    yield second
    second.close()


@pytest.fixture
def pair(student: TestClient, teacher: TestClient) -> tuple[TestClient, TestClient]:
    assert student.put("/api/cles/moi", json=_identity()).json() == {"version": 1}
    assert teacher.put("/api/cles/moi", json=_identity()).json() == {"version": 1}
    return student, teacher


def _direct(client: TestClient) -> dict:
    return next(c for c in client.get("/api/conversations").json() if c["id"] == "girard-maths")


def test_key_lifecycle(student: TestClient, teacher: TestClient) -> None:
    assert student.get("/api/cles/moi").status_code == 404
    bad = {**_identity(), "clePublique": _b64(b"not a key" * 10)}
    assert student.put("/api/cles/moi", json=bad).status_code == 400
    identity = _identity()
    assert student.put("/api/cles/moi", json=identity).json() == {"version": 1}
    mine = student.get("/api/cles/moi").json()
    assert mine["clePublique"] == identity["clePublique"] and mine["sauvegarde"] == identity["sauvegarde"]
    assert teacher.get(f"/api/cles/{CAMILLE}").json()["version"] == 1
    assert teacher.get(f"/api/cles/{CAMILLE}/1").json()["clePublique"] == identity["clePublique"]
    assert teacher.get(f"/api/cles/{CAMILLE}/2").status_code == 404

    new_backup = {**_identity()["sauvegarde"]}
    assert student.put("/api/cles/moi/sauvegarde", json={"version": 1, "sauvegarde": new_backup}).status_code == 204
    assert student.get("/api/cles/moi").json()["sauvegarde"] == new_backup
    assert student.put("/api/cles/moi", json=_identity()).json() == {"version": 2}
    assert student.put("/api/cles/moi/sauvegarde", json={"version": 1, "sauvegarde": new_backup}).status_code == 409


def test_direct_conversation_switches_to_end_to_end(student: TestClient, teacher: TestClient) -> None:
    assert _direct(student)["chiffrement"] == "serveur"
    student.put("/api/cles/moi", json=_identity())
    assert _direct(student)["chiffrement"] == "serveur"
    assert student.post(f"{DIRECT}/messages", json={"contenu": "encore en clair"}).status_code == 201
    teacher.put("/api/cles/moi", json=_identity())
    assert _direct(student)["chiffrement"] == "bout-en-bout"
    assert student.post(f"{DIRECT}/messages", json={"contenu": "en clair"}).status_code == 409


def test_encrypted_messages_are_opaque_to_the_server(pair) -> None:
    student, teacher = pair
    envelope = _envelope({CAMILLE: 1, GIRARD: 1})
    sent = student.post(f"{DIRECT}/messages", json={"type": "chiffre", "chiffre": envelope})
    assert sent.status_code == 201, sent.text
    message = sent.json()
    assert message["type"] == "chiffre" and message["contenu"] == ""
    assert message["donnees"] == envelope

    received = teacher.get(f"{DIRECT}/messages").json()[-1]
    assert received["donnees"]["donnees"] == envelope["donnees"]
    last = _direct(teacher)["dernierMessage"]
    assert last["contenu"] == "Message chiffré de bout en bout" and last["chiffre"]["iv"] == envelope["iv"]

    reply = student.post(
        f"{DIRECT}/messages",
        json={"type": "chiffre", "chiffre": _envelope({CAMILLE: 1, GIRARD: 1}), "reponseA": message["id"]},
    ).json()
    assert reply["reponseA"]["chiffre"]["iv"] == envelope["iv"]
    assert student.get("/api/recherche", params={"q": "chiffr"}).json() == []


def test_envelopes_must_match_current_keys(pair) -> None:
    student, teacher = pair
    stale = {"type": "chiffre", "chiffre": _envelope({CAMILLE: 1, GIRARD: 2})}
    assert student.post(f"{DIRECT}/messages", json=stale).status_code == 409
    teacher.put("/api/cles/moi", json=_identity())
    old = {"type": "chiffre", "chiffre": _envelope({CAMILLE: 1, GIRARD: 1})}
    assert student.post(f"{DIRECT}/messages", json=old).status_code == 409
    fresh = {"type": "chiffre", "chiffre": _envelope({CAMILLE: 1, GIRARD: 2})}
    assert student.post(f"{DIRECT}/messages", json=fresh).status_code == 201
    group = {"type": "chiffre", "chiffre": _envelope({CAMILLE: 1, GIRARD: 2})}
    assert student.post(f"{GROUP}/messages", json=group).status_code == 400
    assert student.post(f"{GROUP}/messages", json={"contenu": "les groupes restent possibles"}).status_code == 201


def test_encrypted_edits(pair) -> None:
    student, _ = pair
    versions = {CAMILLE: 1, GIRARD: 1}
    message = student.post(f"{DIRECT}/messages", json={"type": "chiffre", "chiffre": _envelope(versions)}).json()
    url = f"{DIRECT}/messages/{message['id']}"
    assert student.patch(url, json={"contenu": "en clair"}).status_code == 400
    edited = _envelope(versions)
    updated = student.patch(url, json={"chiffre": edited}).json()
    assert updated["donnees"]["iv"] == edited["iv"] and updated["modifie"] is True


def test_encrypted_files_are_stored_as_sent(pair) -> None:
    student, teacher = pair
    plain = student.post(
        f"{DIRECT}/medias", files={"fichier": ("a.pdf", b"%PDF-1.4", "application/pdf")}, data={"type": "fichier"}
    )
    assert plain.status_code == 409
    blob = os.urandom(2048)
    sent = student.post(
        f"{DIRECT}/medias-chiffres",
        files={"fichier": ("blob", blob, "application/octet-stream")},
        data={"chiffre": json.dumps(_envelope({CAMILLE: 1, GIRARD: 1}))},
    )
    assert sent.status_code == 201, sent.text
    message = sent.json()
    download = teacher.get(message["donnees"]["url"])
    assert download.content == blob
    assert download.headers["content-type"] == "application/octet-stream"
    assert "attachment" in download.headers["content-disposition"]


def test_reports_of_encrypted_messages_use_the_reporter_excerpt(pair, client: TestClient) -> None:
    student, teacher = pair
    message = student.post(
        f"{DIRECT}/messages", json={"type": "chiffre", "chiffre": _envelope({CAMILLE: 1, GIRARD: 1})}
    ).json()
    report = {
        "cible": "message",
        "messageId": message["id"],
        "motif": "autre",
        "extrait": "Texte déchiffré par Mme Girard",
    }
    assert teacher.post("/api/signalements", json=report).status_code == 201
    admin = TestClient(client.app)
    login(admin, "admin.lycee", "admin2026")
    listed = admin.get("/api/admin/signalements").json()[0]
    assert listed["message"]["extrait"] == "Texte déchiffré par Mme Girard" and listed["message"]["chiffre"] is True
    context = admin.get(f"/api/admin/signalements/{listed['id']}/contexte").json()
    assert next(item for item in context if item["signale"])["apercu"] == "Message chiffré de bout en bout"
    admin.close()


def test_keys_are_erased_with_the_account(pair, client: TestClient) -> None:
    admin = TestClient(client.app)
    login(admin, "admin.lycee", "admin2026")
    admin.delete(f"/api/admin/users/{GIRARD}")
    assert query("SELECT COUNT(*) FROM user_keys WHERE user_id = %s", GIRARD) == [(0,)]
    admin.close()


def test_push_carries_the_envelope_unless_previews_are_hidden(push_app) -> None:
    client, sent = push_app
    login(client, "camille.bernard", "lycee2026")
    teacher = TestClient(client.app)
    login(teacher, "prof.girard", "prof2026")
    teacher.post("/api/notifications", json={"endpoint": FCM, "keys": KEYS})
    client.put("/api/cles/moi", json=_identity())
    teacher.put("/api/cles/moi", json=_identity())
    envelope = _envelope({CAMILLE: 1, GIRARD: 1})
    client.post(f"{DIRECT}/messages", json={"type": "chiffre", "chiffre": envelope})
    payload = sent[-1][1]
    assert payload["chiffre"]["iv"] == envelope["iv"] and payload["auteurId"] == CAMILLE
    assert payload["body"] == "Message chiffré de bout en bout"

    teacher.put("/api/notifications/preferences", json={"apercu": False})
    client.post(f"{DIRECT}/messages", json={"type": "chiffre", "chiffre": _envelope({CAMILLE: 1, GIRARD: 1})})
    hidden = sent[-1][1]
    assert "chiffre" not in hidden and hidden["title"] == "Nouvelle notification"
    teacher.close()
