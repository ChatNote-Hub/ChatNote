from __future__ import annotations

import threading
from collections import defaultdict

from psycopg import Connection

from app.core.crypto import DecryptionError, TokenCipher
from app.repositories import pronote_credentials
from app.services import pronote
from app.services.pronote import PronoteIdentity, PronoteLoginError, PronoteRegistry


class PronoteSessions:
    def __init__(self, registry: PronoteRegistry, cipher: TokenCipher | None):
        self.registry = registry
        self.cipher = cipher
        self._locks: defaultdict[str, threading.Lock] = defaultdict(threading.Lock)
        self._guard = threading.Lock()

    @property
    def persistent(self) -> bool:
        return self.cipher is not None

    def remember(self, conn: Connection, user_id: str, token_hash: str, identity: PronoteIdentity) -> None:
        self.registry.put(token_hash, identity)
        if self.cipher is not None and identity.mobile_token is not None:
            pronote_credentials.save(conn, self.cipher, user_id, identity.mobile_token)

    def forget(self, conn: Connection, user_id: str, token_hash: str) -> None:
        self.registry.drop(token_hash)
        pronote_credentials.delete(conn, user_id)

    def identity_for(
        self, conn: Connection, user_id: str, token_hash: str, establishment_name: str
    ) -> PronoteIdentity | None:
        found = self.registry.get(token_hash)
        if found is not None or self.cipher is None:
            return found
        with self._lock_for(user_id):
            found = self.registry.get(token_hash)
            if found is not None:
                return found
            return self._reconnect(conn, user_id, token_hash, establishment_name)

    def _reconnect(
        self, conn: Connection, user_id: str, token_hash: str, establishment_name: str
    ) -> PronoteIdentity | None:
        assert self.cipher is not None
        try:
            stored = pronote_credentials.load(conn, self.cipher, user_id)
        except DecryptionError:
            stored = None
            pronote_credentials.delete(conn, user_id)
        if stored is None:
            conn.commit()
            return None
        try:
            identity = pronote.login_token(stored, establishment_name)
        except PronoteLoginError:
            pronote_credentials.delete(conn, user_id)
            conn.commit()
            return None
        self.remember(conn, user_id, token_hash, identity)
        conn.commit()
        return identity

    def _lock_for(self, user_id: str) -> threading.Lock:
        with self._guard:
            return self._locks[user_id]
