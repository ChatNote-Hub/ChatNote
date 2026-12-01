from __future__ import annotations

from psycopg import Connection
from upnote import MobileToken

from app.core.crypto import TokenCipher


def save(conn: Connection, cipher: TokenCipher, user_id: str, token: MobileToken) -> None:
    conn.execute(
        "INSERT INTO pronote_credentials (user_id, pronote_url, username, device_uuid, token_encrypted)"
        " VALUES (%s, %s, %s, %s, %s)"
        " ON CONFLICT (user_id) DO UPDATE SET pronote_url = EXCLUDED.pronote_url,"
        " username = EXCLUDED.username, device_uuid = EXCLUDED.device_uuid,"
        " token_encrypted = EXCLUDED.token_encrypted, updated_at = now()",
        (user_id, token.url, token.username, token.device_uuid, cipher.encrypt(token.token)),
    )


def load(conn: Connection, cipher: TokenCipher, user_id: str) -> MobileToken | None:
    row = conn.execute("SELECT * FROM pronote_credentials WHERE user_id = %s", (user_id,)).fetchone()
    if row is None:
        return None
    return MobileToken(
        url=row["pronote_url"],
        username=row["username"],
        token=cipher.decrypt(row["token_encrypted"]),
        device_uuid=row["device_uuid"],
    )


def delete(conn: Connection, user_id: str) -> None:
    conn.execute("DELETE FROM pronote_credentials WHERE user_id = %s", (user_id,))
