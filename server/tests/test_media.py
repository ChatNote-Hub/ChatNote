from __future__ import annotations

import io
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.core.config import Settings
from app.services.storage import LocalStorage
from tests.conftest import file_report, login

GROUP = "/api/conversations/terminale-g3"
GPS_TAG = 0x8825


def _photo(size=(3000, 2000), mode="RGB", fmt="JPEG", with_gps=True) -> bytes:
    image = Image.new(mode, size, (200, 30, 30, 128) if mode == "RGBA" else (200, 30, 30))
    exif = Image.Exif()
    exif[0x010F] = "PhoneMaker"
    if with_gps:
        exif[GPS_TAG] = {1: "N", 2: (48.0, 51.0, 24.0), 3: "E", 4: (2.0, 21.0, 3.0)}
    buffer = io.BytesIO()
    image.save(buffer, fmt, exif=exif) if fmt == "JPEG" else image.save(buffer, fmt)
    return buffer.getvalue()


def _upload(client: TestClient, kind: str, name: str, data: bytes, mime: str, **fields) -> object:
    return client.post(
        f"{GROUP}/medias",
        files={"fichier": (name, data, mime)},
        data={"type": kind, **{key: str(value) for key, value in fields.items()}},
    )


def _media_files(settings: Settings) -> list[Path]:
    return [path for path in Path(settings.media_dir).rglob("*") if path.is_file()]


def test_photo_is_reencoded_without_metadata(student: TestClient, settings: Settings) -> None:
    original = _photo()
    assert GPS_TAG in Image.open(io.BytesIO(original)).getexif()

    response = _upload(student, "image", "IMG_0042.HEIC.jpg", original, "image/jpeg", contenu="Le tableau")
    assert response.status_code == 201, response.text
    message = response.json()
    assert message["type"] == "image"
    assert message["contenu"] == "Le tableau"
    data = message["donnees"]
    assert data["mime"] == "image/jpeg"
    assert (data["largeur"], data["hauteur"]) == (2048, 1365)
    assert data["url"] == f"/api/medias/{data['pieceJointe']}"

    stored = student.get(data["url"])
    assert stored.status_code == 200
    assert stored.headers["content-type"] == "image/jpeg"
    assert stored.headers["x-content-type-options"] == "nosniff"
    assert "sandbox" in stored.headers["content-security-policy"]
    assert stored.headers["content-disposition"].startswith("inline")
    image = Image.open(io.BytesIO(stored.content))
    assert image.size == (2048, 1365)
    assert len(image.getexif()) == 0

    thumbnail = Image.open(io.BytesIO(student.get(data["miniature"]).content))
    assert max(thumbnail.size) == 480
    assert len(_media_files(settings)) == 2


def test_transparent_png_stays_png(student: TestClient) -> None:
    response = _upload(student, "image", "logo.png", _photo((300, 300), "RGBA", "PNG"), "image/png")
    assert response.json()["donnees"]["mime"] == "image/png"
    assert response.json()["donnees"]["nom"] == "logo.png"


@pytest.mark.parametrize(
    ("kind", "name", "data"),
    [
        ("image", "x.svg", b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
        ("image", "x.jpg", b"<html><script>alert(1)</script></html>"),
        ("fichier", "page.html", b"<html><script>alert(1)</script></html>"),
        ("fichier", "virus.exe", b"MZ\x90\x00" + b"\x00" * 100),
        ("fichier", "fake.pdf", b"<html>not a pdf</html>"),
        ("fichier", "notes.txt", b"\x00\x01\x02binary"),
        ("vocal", "voice.webm", b"not audio at all"),
        ("image", "empty.png", b""),
    ],
)
def test_dangerous_or_unknown_content_is_rejected(student: TestClient, kind: str, name: str, data: bytes) -> None:
    assert _upload(student, kind, name, data, "application/octet-stream").status_code == 415


def test_files_are_always_downloaded(student: TestClient) -> None:
    pdf = b"%PDF-1.7\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"
    response = _upload(student, "fichier", "../../Devoir maison n°3.pdf", pdf, "application/pdf")
    assert response.status_code == 201, response.text
    data = response.json()["donnees"]
    assert data["nom"] == "Devoir maison n°3.pdf"
    assert data["taille"] == len(pdf)
    download = student.get(data["url"])
    assert download.content == pdf
    assert download.headers["content-type"] == "application/pdf"
    disposition = download.headers["content-disposition"]
    assert disposition.startswith("attachment")
    assert "filename*=UTF-8''Devoir%20maison%20n%C2%B03.pdf" in disposition


def test_office_documents_need_a_matching_signature(student: TestClient) -> None:
    docx = b"PK\x03\x04" + b"\x00" * 200
    assert _upload(student, "fichier", "expose.docx", docx, "application/octet-stream").status_code == 201
    assert _upload(student, "fichier", "expose.exe", docx, "application/octet-stream").status_code == 415


def test_voice_message(student: TestClient) -> None:
    webm = b"\x1a\x45\xdf\xa3" + b"\x00" * 500
    response = _upload(student, "vocal", "blob", webm, "audio/webm", dureeMs=12_400)
    assert response.status_code == 201, response.text
    data = response.json()["donnees"]
    assert data["mime"] == "audio/webm"
    assert data["dureeMs"] == 12_400
    assert student.get(data["url"]).headers["content-disposition"].startswith("inline")
    preview = student.get("/api/conversations").json()[0]["dernierMessage"]["contenu"]
    assert preview == "Message vocal · 0:12"


def test_voice_message_too_long(student: TestClient) -> None:
    webm = b"\x1a\x45\xdf\xa3" + b"\x00" * 500
    assert _upload(student, "vocal", "blob", webm, "audio/webm", dureeMs=180_000).status_code == 415


def test_size_limit(student: TestClient, settings: Settings) -> None:
    big = b"%PDF-" + b"0" * settings.max_upload_bytes
    assert _upload(student, "fichier", "big.pdf", big, "application/pdf").status_code == 413
    assert _media_files(settings) == []


def test_uploads_require_membership(admin: TestClient) -> None:
    assert _upload(admin, "fichier", "a.pdf", b"%PDF-1.4", "application/pdf").status_code == 404


def test_downloads_require_membership_or_an_open_report(client: TestClient) -> None:
    login(client, "camille.bernard", "lycee2026")
    direct = client.post("/api/conversations", json={"membreId": "eleve-lea-fabre"}).json()
    response = client.post(
        f"/api/conversations/{direct['id']}/medias",
        files={"fichier": ("a.pdf", b"%PDF-1.4 secret", "application/pdf")},
        data={"type": "fichier"},
    )
    url = response.json()["donnees"]["url"]
    message_id = response.json()["id"]
    client.post("/api/auth/logout")
    assert client.get(url).status_code == 401
    login(client, "admin.lycee", "admin2026")
    assert client.get(url).status_code == 404
    assert client.get("/api/medias/does-not-exist").status_code == 404
    file_report(message_id, direct["id"], "eleve-camille-bernard")
    assert client.get(url).content == b"%PDF-1.4 secret"
    assert [entry["action"] for entry in client.get("/api/admin/journal").json()] == ["piece_jointe"]


def test_report_deletion_removes_files(client: TestClient, settings: Settings) -> None:
    login(client, "camille.bernard", "lycee2026")
    message = _upload(client, "image", "a.jpg", _photo((50, 50)), "image/jpeg").json()
    assert len(_media_files(settings)) == 2
    report_id = file_report(message["id"], "terminale-g3", "eleve-camille-bernard")
    client.post("/api/auth/logout")
    login(client, "admin.lycee", "admin2026")
    decision = {"statut": "traite", "supprimerMessage": True}
    assert client.patch(f"/api/admin/signalements/{report_id}", json=decision).status_code == 200
    assert _media_files(settings) == []
    assert client.get(message["donnees"]["url"]).status_code == 404


def test_orphan_files_are_swept(tmp_path: Path) -> None:
    storage = LocalStorage(tmp_path)
    kept, orphan = storage.new_key("demo"), storage.new_key("demo")
    storage.save(kept, b"a")
    storage.save(orphan, b"b")
    assert storage.sweep({kept}) == 1
    assert storage.exists(kept) and not storage.exists(orphan)


def test_storage_rejects_path_traversal(tmp_path: Path) -> None:
    storage = LocalStorage(tmp_path)
    for key in ("../etc/passwd", "demo/../../x", "/abs/x", "demo/a/b"):
        with pytest.raises(ValueError):
            storage.path(key)
