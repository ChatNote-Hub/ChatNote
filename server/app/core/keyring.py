from __future__ import annotations

import base64
import hashlib
import os
from pathlib import Path

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

KEY_BYTES = 32
NONCE_BYTES = 12
FORMAT = b"\x01"


class SealError(Exception):
    pass


def new_key() -> bytes:
    return AESGCM.generate_key(bit_length=KEY_BYTES * 8)


def seal(key: bytes, data: bytes, context: str) -> bytes:
    nonce = os.urandom(NONCE_BYTES)
    return FORMAT + nonce + AESGCM(key).encrypt(nonce, data, context.encode())


def unseal(key: bytes, blob: bytes, context: str) -> bytes:
    blob = bytes(blob)
    if not blob.startswith(FORMAT):
        raise SealError("Unknown ciphertext format.")
    nonce = blob[1 : 1 + NONCE_BYTES]
    try:
        return AESGCM(key).decrypt(nonce, blob[1 + NONCE_BYTES :], context.encode())
    except InvalidTag as exc:
        raise SealError("Ciphertext cannot be authenticated with this key.") from exc


def key_id(key: bytes) -> str:
    return hashlib.sha256(key).hexdigest()[:16]


class Keyring:
    def __init__(self, keys: list[bytes]):
        if not keys or any(len(key) != KEY_BYTES for key in keys):
            raise ValueError("The data keyring must contain 256-bit keys.")
        self._keys = {key_id(key): key for key in keys}
        self.active_id = key_id(keys[-1])

    @property
    def ids(self) -> list[str]:
        return list(self._keys)

    def wrap(self, data_key: bytes, context: str) -> tuple[str, bytes]:
        return self.active_id, seal(self._keys[self.active_id], data_key, context)

    def unwrap(self, kid: str, wrapped: bytes, context: str) -> bytes:
        key = self._keys.get(kid)
        if key is None:
            raise SealError(f"Master key {kid} is missing from the keyring.")
        return unseal(key, wrapped, context)

    def rotated(self) -> Keyring:
        return Keyring([*self._keys.values(), new_key()])

    def pruned(self) -> Keyring:
        return Keyring([self._keys[self.active_id]])

    def lines(self) -> str:
        return "".join(base64.b64encode(key).decode() + "\n" for key in self._keys.values())


def load_keyring(path: str | Path) -> Keyring:
    path = Path(path)
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        write_keyring(path, Keyring([new_key()]))
    keys = [base64.b64decode(line) for line in path.read_text(encoding="ascii").split() if line.strip()]
    return Keyring(keys)


def write_keyring(path: str | Path, keyring: Keyring) -> None:
    path = Path(path)
    temporary = path.with_suffix(".tmp")
    descriptor = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(descriptor, "w", encoding="ascii") as handle:
        handle.write(keyring.lines())
    os.replace(temporary, path)
