from __future__ import annotations

from functools import lru_cache

MATHS_SHEET_ID = "demo-fiche-maths"
MATHS_SHEET_NAME = "Fiche d'exercices - suites.pdf"

MATHS_LINES = (
    "Fiche d'exercices - Suites numeriques",
    "",
    "Exercice 12",
    "Soit (u_n) definie par u_0 = 2 et u_(n+1) = 0,5 u_n + 3.",
    "1. Calculer u_1, u_2 et u_3.",
    "2. Montrer par recurrence que u_n <= 6 pour tout n.",
    "3. Etudier le sens de variation de (u_n).",
    "",
    "Exercice 13",
    "On pose v_n = u_n - 6. Montrer que (v_n) est geometrique.",
    "En deduire l'expression de u_n puis sa limite.",
)


def _escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def minimal_pdf(lines: tuple[str, ...]) -> bytes:
    commands = ["BT", "/F1 12 Tf", "16 TL", "56 780 Td"]
    for index, line in enumerate(lines):
        size = 16 if index == 0 else 12
        commands.append(f"/F1 {size} Tf ({_escape(line)}) Tj T*")
    commands.append("ET")
    stream = "\n".join(commands).encode("latin-1")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R"
        b" /Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length " + str(len(stream)).encode() + b" >>\nstream\n" + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    output = bytearray(b"%PDF-1.4\n")
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(len(output))
        output += f"{number} 0 obj\n".encode() + body + b"\nendobj\n"
    xref = len(output)
    output += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode()
    for offset in offsets:
        output += f"{offset:010d} 00000 n \n".encode()
    output += f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
    return bytes(output)


@lru_cache(maxsize=1)
def maths_sheet() -> bytes:
    return minimal_pdf(MATHS_LINES)


def get(file_id: str) -> tuple[str, bytes] | None:
    if file_id == MATHS_SHEET_ID:
        return MATHS_SHEET_NAME, maths_sheet()
    return None
