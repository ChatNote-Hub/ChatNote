from __future__ import annotations

from datetime import datetime, timedelta, timezone

from psycopg import Connection

from app.services.storage import LocalStorage

ACCESS_LOG_YEARS = 3


def purge(conn: Connection, storage: LocalStorage, days: int, now: datetime | None = None) -> dict[str, int]:
    if days <= 0:
        return {"messages": 0, "signalements": 0, "journal": 0}
    cutoff = (now or datetime.now(timezone.utc)) - timedelta(days=days)
    keys = [
        key
        for row in conn.execute(
            "SELECT a.storage_key, a.thumbnail_key FROM attachments a JOIN messages m ON m.id = a.message_id"
            " WHERE m.created_at < %s",
            (cutoff,),
        ).fetchall()
        for key in (row["storage_key"], row["thumbnail_key"])
        if key
    ]
    removed = conn.execute("DELETE FROM messages WHERE created_at < %s", (cutoff,)).rowcount
    closed = conn.execute("DELETE FROM reports WHERE status <> 'ouvert' AND created_at < %s", (cutoff,)).rowcount
    journal = conn.execute(
        "DELETE FROM content_access_log WHERE created_at < now() - make_interval(years => %s)", (ACCESS_LOG_YEARS,)
    ).rowcount
    conn.commit()
    for key in keys:
        storage.delete(key)
    return {"messages": removed, "signalements": closed, "journal": journal}
