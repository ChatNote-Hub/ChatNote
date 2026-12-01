from __future__ import annotations

import io
import re
import unicodedata
import warnings
from dataclasses import dataclass, field

from PIL import Image, ImageOps, UnidentifiedImageError

MAX_PIXELS = 40_000_000
MAX_IMAGE_SIDE = 2048
THUMBNAIL_SIDE = 480
JPEG_QUALITY = 85

IMAGE_FORMATS = {"JPEG", "PNG", "WEBP", "GIF"}

AUDIO_SIGNATURES = (
    (b"\x1a\x45\xdf\xa3", 0, "audio/webm", "webm"),
    (b"OggS", 0, "audio/ogg", "ogg"),
    (b"ID3", 0, "audio/mpeg", "mp3"),
    (b"\xff\xfb", 0, "audio/mpeg", "mp3"),
    (b"\xff\xf3", 0, "audio/mpeg", "mp3"),
    (b"ftyp", 4, "audio/mp4", "m4a"),
)

ZIP_DOCUMENTS = {
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "odt": "application/vnd.oasis.opendocument.text",
    "ods": "application/vnd.oasis.opendocument.spreadsheet",
    "odp": "application/vnd.oasis.opendocument.presentation",
    "zip": "application/zip",
}
OLE_DOCUMENTS = {"doc": "application/msword", "xls": "application/vnd.ms-excel", "ppt": "application/vnd.ms-powerpoint"}
TEXT_DOCUMENTS = {"txt": "text/plain", "csv": "text/csv", "md": "text/markdown"}


class MediaRejected(ValueError):
    pass


@dataclass
class ProcessedMedia:
    kind: str
    filename: str
    content_type: str
    data: bytes
    thumbnail: bytes | None = None
    details: dict = field(default_factory=dict)


def safe_filename(name: str, fallback: str) -> str:
    name = unicodedata.normalize("NFC", (name or "").replace("\\", "/").rsplit("/", 1)[-1])
    name = re.sub(r"[\x00-\x1f\x7f\"<>:|?*]+", "", name).strip(" .")
    return name[:120] or fallback


def _extension(name: str) -> str:
    return name.rsplit(".", 1)[-1].lower() if "." in name else ""


def _encode(image: Image.Image, side: int) -> tuple[bytes, str, str]:
    copy = image.copy()
    copy.thumbnail((side, side), Image.Resampling.LANCZOS)
    has_alpha = copy.mode in ("RGBA", "LA") or (copy.mode == "P" and "transparency" in copy.info)
    buffer = io.BytesIO()
    if has_alpha:
        copy.convert("RGBA").save(buffer, "PNG", optimize=True)
        return buffer.getvalue(), "image/png", "png"
    copy.convert("RGB").save(buffer, "JPEG", quality=JPEG_QUALITY, optimize=True, progressive=True)
    return buffer.getvalue(), "image/jpeg", "jpg"


def process_image(data: bytes, filename: str) -> ProcessedMedia:
    Image.MAX_IMAGE_PIXELS = MAX_PIXELS
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(data)) as probe:
                if probe.format not in IMAGE_FORMATS:
                    raise MediaRejected("Format d'image non pris en charge (JPEG, PNG, WebP ou GIF).")
                probe.verify()
            with Image.open(io.BytesIO(data)) as image:
                image.seek(0)
                upright = ImageOps.exif_transpose(image)
                upright.load()
    except (Image.DecompressionBombError, Image.DecompressionBombWarning) as exc:
        raise MediaRejected("Image trop grande.") from exc
    except (UnidentifiedImageError, OSError, SyntaxError) as exc:
        raise MediaRejected("Image illisible ou corrompue.") from exc

    full, content_type, extension = _encode(upright, MAX_IMAGE_SIDE)
    thumbnail, _, _ = _encode(upright, THUMBNAIL_SIDE)
    stem = safe_filename(filename, "photo").rsplit(".", 1)[0] or "photo"
    with Image.open(io.BytesIO(full)) as stored:
        width, height = stored.size
    return ProcessedMedia(
        kind="image",
        filename=f"{stem}.{extension}",
        content_type=content_type,
        data=full,
        thumbnail=thumbnail,
        details={"largeur": width, "hauteur": height},
    )


def sniff_audio(data: bytes) -> tuple[str, str] | None:
    for signature, offset, content_type, extension in AUDIO_SIGNATURES:
        if data[offset : offset + len(signature)] == signature:
            return content_type, extension
    if data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return "audio/wav", "wav"
    return None


def process_voice(data: bytes, duration_ms: int | None, max_seconds: int) -> ProcessedMedia:
    sniffed = sniff_audio(data)
    if sniffed is None:
        raise MediaRejected("Format audio non pris en charge.")
    if duration_ms is not None and not 0 < duration_ms <= max_seconds * 1000:
        raise MediaRejected(f"Un message vocal dure au plus {max_seconds // 60} minutes.")
    content_type, extension = sniffed
    return ProcessedMedia(
        kind="vocal",
        filename=f"message-vocal.{extension}",
        content_type=content_type,
        data=data,
        details={"dureeMs": duration_ms},
    )


def _document_type(data: bytes, extension: str) -> str | None:
    if data.startswith(b"%PDF-"):
        return "application/pdf"
    if data.startswith(b"PK\x03\x04") and extension in ZIP_DOCUMENTS:
        return ZIP_DOCUMENTS[extension]
    if data.startswith(b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1") and extension in OLE_DOCUMENTS:
        return OLE_DOCUMENTS[extension]
    if extension in TEXT_DOCUMENTS and b"\x00" not in data[:4096]:
        try:
            data.decode("utf-8")
        except UnicodeDecodeError:
            return None
        return TEXT_DOCUMENTS[extension]
    return None


def process_file(data: bytes, filename: str) -> ProcessedMedia:
    name = safe_filename(filename, "document")
    content_type = _document_type(data, _extension(name))
    if content_type is None:
        raise MediaRejected("Type de fichier non autorisé (PDF, documents Office ou LibreOffice, texte, ZIP).")
    return ProcessedMedia(kind="fichier", filename=name, content_type=content_type, data=data)


def process(
    kind: str, data: bytes, filename: str, *, duration_ms: int | None, max_voice_seconds: int
) -> ProcessedMedia:
    if not data:
        raise MediaRejected("Le fichier est vide.")
    if kind == "image":
        return process_image(data, filename)
    if kind == "vocal":
        return process_voice(data, duration_ms, max_voice_seconds)
    return process_file(data, filename)
