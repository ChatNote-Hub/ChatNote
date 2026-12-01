from __future__ import annotations

import base64
import hashlib

from cryptography.fernet import Fernet, InvalidToken


class DecryptionError(Exception):
    pass


class TokenCipher:
    def __init__(self, secret: str):
        if len(secret) < 32:
            raise ValueError("CHATNOTE_SECRET_KEY must be at least 32 characters long.")
        key = base64.urlsafe_b64encode(hashlib.sha256(secret.encode()).digest())
        self._fernet = Fernet(key)

    def encrypt(self, value: str) -> str:
        return self._fernet.encrypt(value.encode()).decode()

    def decrypt(self, value: str) -> str:
        try:
            return self._fernet.decrypt(value.encode()).decode()
        except InvalidToken as exc:
            raise DecryptionError("Stored PRONOTE token cannot be decrypted with the current secret key.") from exc
