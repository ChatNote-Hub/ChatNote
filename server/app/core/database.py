from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
from importlib import resources

from psycopg import Connection
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool


class Database:
    def __init__(self, url: str, min_size: int = 1, max_size: int = 10):
        self.pool = ConnectionPool(
            url,
            min_size=min_size,
            max_size=max_size,
            open=False,
            kwargs={"row_factory": dict_row},
        )

    def open(self) -> None:
        self.pool.open(wait=True, timeout=30)

    def close(self) -> None:
        self.pool.close()

    @contextmanager
    def connection(self) -> Iterator[Connection]:
        with self.pool.connection() as conn:
            yield conn

    def migrate(self) -> None:
        schema = resources.files("app.db").joinpath("schema.sql").read_text(encoding="utf-8")
        with self.connection() as conn:
            conn.execute(schema)

    def is_empty(self) -> bool:
        with self.connection() as conn:
            row = conn.execute("SELECT NOT EXISTS (SELECT 1 FROM users) AS empty").fetchone()
            return bool(row and row["empty"])
