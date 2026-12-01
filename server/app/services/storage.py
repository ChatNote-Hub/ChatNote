from __future__ import annotations

import os
import re
import secrets
from pathlib import Path

KEY_PATTERN = re.compile(r"^[a-z0-9_-]+/[a-zA-Z0-9_-]+$")


class LocalStorage:
    def __init__(self, root: str | Path):
        self.root = Path(root).resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    @staticmethod
    def new_key(namespace: str) -> str:
        return f"{namespace}/{secrets.token_urlsafe(24)}"

    def path(self, key: str) -> Path:
        if not KEY_PATTERN.match(key):
            raise ValueError(f"Invalid storage key: {key!r}")
        path = (self.root / key).resolve()
        if self.root not in path.parents:
            raise ValueError(f"Storage key escapes the media directory: {key!r}")
        return path

    def save(self, key: str, data: bytes) -> None:
        path = self.path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        temporary = path.with_suffix(".part")
        temporary.write_bytes(data)
        os.replace(temporary, path)

    def exists(self, key: str) -> bool:
        return self.path(key).is_file()

    def delete(self, key: str) -> None:
        self.path(key).unlink(missing_ok=True)

    def keys(self) -> set[str]:
        return {
            f"{file.parent.name}/{file.name}"
            for file in self.root.glob("*/*")
            if file.is_file() and KEY_PATTERN.match(f"{file.parent.name}/{file.name}")
        }

    def sweep(self, keep: set[str]) -> int:
        removed = 0
        for key in self.keys() - keep:
            self.delete(key)
            removed += 1
        return removed
