from __future__ import annotations

import json
from collections import OrderedDict
from typing import Any

from psycopg import Connection

from app.core.keyring import Keyring, new_key, seal, unseal

Row = dict[str, Any]

SCOPES = {
    "conversation": ("conversation_keys", "conversation_id"),
    "establishment": ("establishment_keys", "establishment_id"),
}
CACHE_SIZE = 4096

_keyring: Keyring | None = None
_unwrapped: OrderedDict[tuple[str, bytes], bytes] = OrderedDict()


def configure(keyring: Keyring) -> None:
    global _keyring
    _keyring = keyring
    _unwrapped.clear()


def keyring() -> Keyring:
    if _keyring is None:
        raise RuntimeError("The data keyring is not configured.")
    return _keyring


def _unwrap(scope: str, owner: str, kid: str, wrapped: bytes) -> bytes:
    cache_key = (kid, bytes(wrapped))
    found = _unwrapped.get(cache_key)
    if found is None:
        found = keyring().unwrap(kid, wrapped, f"{scope}:{owner}")
        _unwrapped[cache_key] = found
        if len(_unwrapped) > CACHE_SIZE:
            _unwrapped.popitem(last=False)
    return found


def data_keys(conn: Connection, scope: str, owners: set[str]) -> dict[str, bytes]:
    table, column = SCOPES[scope]
    owners = {owner for owner in owners if owner}
    if not owners:
        return {}
    rows = conn.execute(f"SELECT * FROM {table} WHERE {column} = ANY(%s)", (list(owners),)).fetchall()
    found = {row[column]: _unwrap(scope, row[column], row["kek_id"], row["wrapped"]) for row in rows}
    for owner in owners - found.keys():
        kid, wrapped = keyring().wrap(new_key(), f"{scope}:{owner}")
        conn.execute(
            f"INSERT INTO {table} ({column}, kek_id, wrapped) VALUES (%s, %s, %s) ON CONFLICT DO NOTHING",
            (owner, kid, wrapped),
        )
        row = conn.execute(f"SELECT * FROM {table} WHERE {column} = %s", (owner,)).fetchone()
        assert row is not None
        found[owner] = _unwrap(scope, owner, row["kek_id"], row["wrapped"])
    return found


def data_key(conn: Connection, scope: str, owner: str) -> bytes:
    return data_keys(conn, scope, {owner})[owner]


def seal_bytes(conn: Connection, scope: str, owner: str, data: bytes, context: str) -> bytes:
    return seal(data_key(conn, scope, owner), data, context)


def open_bytes(conn: Connection, scope: str, owner: str, blob: bytes, context: str) -> bytes:
    return unseal(data_key(conn, scope, owner), blob, context)


def seal_text(conn: Connection, scope: str, owner: str, text: str, context: str) -> bytes:
    return seal_bytes(conn, scope, owner, text.encode(), context)


def open_text(conn: Connection, scope: str, owner: str, blob: bytes, context: str) -> str:
    return open_bytes(conn, scope, owner, blob, context).decode()


def seal_message(conn: Connection, conversation_id: str, message_id: int, contenu: str, payload: Any) -> bytes:
    body = json.dumps({"contenu": contenu, "payload": payload}, ensure_ascii=False).encode()
    return seal_bytes(conn, "conversation", conversation_id, body, f"message:{message_id}")


def reveal(conn: Connection, rows: list[Row]) -> list[Row]:
    keys = data_keys(conn, "conversation", {row["conversation_id"] for row in rows if row.get("sealed")})
    revealed = []
    for row in rows:
        if row.get("sealed"):
            body = json.loads(unseal(keys[row["conversation_id"]], row["sealed"], f"message:{row['id']}"))
            row = {**row, "contenu": body["contenu"], "payload": body["payload"]}
        revealed.append(row)
    return revealed


def rewrap(conn: Connection, target: Keyring) -> int:
    count = 0
    for scope, (table, column) in SCOPES.items():
        for row in conn.execute(f"SELECT * FROM {table}").fetchall():
            context = f"{scope}:{row[column]}"
            plain = keyring().unwrap(row["kek_id"], row["wrapped"], context)
            kid, wrapped = target.wrap(plain, context)
            conn.execute(
                f"UPDATE {table} SET kek_id = %s, wrapped = %s WHERE {column} = %s", (kid, wrapped, row[column])
            )
            count += 1
    return count
