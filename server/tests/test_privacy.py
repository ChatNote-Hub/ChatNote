from __future__ import annotations

from datetime import datetime, timedelta, timezone
from pathlib import Path

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.keyring import load_keyring, write_keyring
from app.repositories import vault
from app.services import retention, sealing
from app.services.storage import LocalStorage
from tests.conftest import DATABASE_URL, execute, file_report, login, query

GROUP = "/api/conversations/terminale-g3"


def _db():
    return psycopg.connect(DATABASE_URL, row_factory=psycopg.rows.dict_row)


def test_messages_are_stored_encrypted(student: TestClient) -> None:
    sent = student.post(f"{GROUP}/messages", json={"contenu": "Rendez-vous à la cafétéria"}).json()
    contenu, payload, sealed = query("SELECT contenu, payload, sealed FROM messages WHERE id = %s", sent["id"])[0]
    assert contenu == "" and payload is None
    assert b"cafet" not in bytes(sealed)
    assert student.get(f"{GROUP}/messages").json()[-1]["contenu"] == "Rendez-vous à la cafétéria"
    assert student.get("/api/conversations").json()[0]["dernierMessage"]["contenu"] == "Rendez-vous à la cafétéria"
    found = student.get("/api/recherche", params={"q": "CAFETERIA"}).json()
    assert [item["id"] for item in found] == [sent["id"]]


def test_edits_stay_encrypted(student: TestClient) -> None:
    sent = student.post(f"{GROUP}/messages", json={"contenu": "brouillon"}).json()
    student.patch(f"{GROUP}/messages/{sent['id']}", json={"contenu": "version finale"})
    assert query("SELECT contenu FROM messages WHERE id = %s", sent["id"]) == [("",)]
    assert student.get(f"{GROUP}/messages").json()[-1]["contenu"] == "version finale"


def test_files_are_encrypted_on_disk(student: TestClient, settings: Settings) -> None:
    data = b"%PDF-1.4 bulletin-confidentiel"
    sent = student.post(
        f"{GROUP}/medias", files={"fichier": ("bulletin.pdf", data, "application/pdf")}, data={"type": "fichier"}
    ).json()
    stored = [path.read_bytes() for path in Path(settings.media_dir).rglob("*") if path.is_file()]
    assert stored and all(b"bulletin-confidentiel" not in blob for blob in stored)
    assert query("SELECT filename FROM attachments") == [("",)]
    response = student.get(sent["donnees"]["url"])
    assert response.content == data
    assert "bulletin.pdf" in response.headers["content-disposition"]


def test_report_context_is_limited_logged_and_disclosed(client: TestClient) -> None:
    login(client, "camille.bernard", "lycee2026")
    lucas = next(m for m in client.get(f"{GROUP}/messages").json() if m["auteurId"] == "eleve-lucas-martin")
    body = {"cible": "message", "messageId": lucas["id"], "motif": "insultes", "details": "Il m'insulte"}
    assert client.post("/api/signalements", json=body).status_code == 201
    assert b"insulte" not in bytes(query("SELECT excerpt_sealed FROM reports")[0][0])
    client.post("/api/auth/logout")

    login(client, "admin.lycee", "admin2026")
    report = client.get("/api/admin/signalements").json()[0]
    assert report["details"] == "Il m'insulte" and report["message"]["extrait"] == lucas["contenu"]
    assert client.get("/api/admin/journal").json() == []
    context = client.get(f"/api/admin/signalements/{report['id']}/contexte").json()
    assert [item["id"] for item in context if item["signale"]] == [lucas["id"]]
    assert len(context) <= 11
    journal = client.get("/api/admin/journal").json()
    assert journal[0]["action"] == "contexte" and journal[0]["par"] == "Administration"

    client.patch(f"/api/admin/signalements/{report['id']}", json={"statut": "rejete"})
    assert client.get(f"/api/admin/signalements/{report['id']}/contexte").status_code == 404
    client.post("/api/auth/logout")

    subjects = query("SELECT subject_ids FROM content_access_log")[0][0]
    assert "eleve-lucas-martin" in subjects
    assert "eleve-camille-bernard" not in subjects and "admin-vie-scolaire" not in subjects


def test_access_log_is_append_only(client: TestClient) -> None:
    execute(
        "INSERT INTO content_access_log (establishment_id, actor_id, actor_nom, action)"
        " VALUES ('e', 'a', 'A', 'contexte')"
    )
    with pytest.raises(psycopg.errors.RaiseException):
        execute("UPDATE content_access_log SET actor_nom = 'X'")
    with pytest.raises(psycopg.errors.RaiseException):
        execute("DELETE FROM content_access_log")


def test_people_see_who_accessed_their_messages(client: TestClient) -> None:
    login(client, "camille.bernard", "lycee2026")
    sent = client.post(f"{GROUP}/messages", json={"contenu": "message signalé"}).json()
    report_id = file_report(sent["id"], "terminale-g3", "eleve-camille-bernard")
    assert client.get("/api/confidentialite").json()["acces"] == []
    client.post("/api/auth/logout")
    login(client, "admin.lycee", "admin2026")
    client.get(f"/api/admin/signalements/{report_id}/contexte")
    client.post("/api/auth/logout")
    login(client, "camille.bernard", "lycee2026")
    overview = client.get("/api/confidentialite").json()
    assert overview["acces"][0]["action"] == "contexte" and overview["conservationJours"] == 365


def test_export_contains_my_own_messages_in_clear(student: TestClient) -> None:
    student.post(f"{GROUP}/messages", json={"contenu": "à exporter"})
    response = student.get("/api/confidentialite/export")
    assert "attachment" in response.headers["content-disposition"]
    data = response.json()
    assert data["profil"]["nom"] == "Camille Bernard"
    assert any(message["contenu"] == "à exporter" for message in data["messages"])
    assert all(set(message) >= {"conversation", "date", "contenu"} for message in data["messages"])


def test_legacy_plaintext_is_sealed(student: TestClient, settings: Settings) -> None:
    execute(
        "INSERT INTO messages (conversation_id, author_id, contenu, type)"
        " VALUES ('terminale-g3', 'eleve-camille-bernard', 'ancien message en clair', 'texte')"
    )
    with _db() as conn:
        assert sealing.seal_legacy(conn, LocalStorage(settings.media_dir))["messages"] == 1
    assert query("SELECT COUNT(*) FROM messages WHERE sealed IS NULL OR contenu <> ''") == [(0,)]
    assert student.get(f"{GROUP}/messages").json()[-1]["contenu"] == "ancien message en clair"


def test_master_key_rotation_keeps_data_readable(student: TestClient, settings: Settings) -> None:
    student.post(f"{GROUP}/messages", json={"contenu": "avant rotation"})
    original = load_keyring(settings.data_key_file)
    rotated = original.rotated()
    write_keyring(settings.data_key_file, rotated)
    vault.configure(rotated)
    with _db() as conn:
        assert vault.rewrap(conn, rotated) > 0
        conn.commit()
    pruned = rotated.pruned()
    write_keyring(settings.data_key_file, pruned)
    vault.configure(pruned)
    assert pruned.active_id != original.active_id
    assert {row[0] for row in query("SELECT kek_id FROM conversation_keys")} == {pruned.active_id}
    assert student.get(f"{GROUP}/messages").json()[-1]["contenu"] == "avant rotation"


def test_retention_purges_old_messages(student: TestClient, settings: Settings) -> None:
    sent = student.post(f"{GROUP}/messages", json={"contenu": "vieux"}).json()
    execute("UPDATE messages SET created_at = now() - interval '400 days' WHERE id = %s", sent["id"])
    with _db() as conn:
        removed = retention.purge(conn, LocalStorage(settings.media_dir), 365)
    assert removed["messages"] >= 1
    assert query("SELECT 1 FROM messages WHERE id = %s", sent["id"]) == []
    with _db() as conn:
        assert retention.purge(conn, LocalStorage(settings.media_dir), 0)["messages"] == 0


def test_hidden_previews_preference(student: TestClient) -> None:
    assert student.get("/api/confidentialite").json()["apercu"] is True
    student.put("/api/notifications/preferences", json={"apercu": False})
    assert student.get("/api/confidentialite").json()["apercu"] is False


def test_retention_cutoff_is_relative_to_now(student: TestClient, settings: Settings) -> None:
    student.post(f"{GROUP}/messages", json={"contenu": "récent"})
    future = datetime.now(timezone.utc) + timedelta(days=10)
    with _db() as conn:
        assert retention.purge(conn, LocalStorage(settings.media_dir), 365, now=future)["messages"] == 0
