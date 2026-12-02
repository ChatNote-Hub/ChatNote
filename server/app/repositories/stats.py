from __future__ import annotations

from typing import Any

from psycopg import Connection

Row = dict[str, Any]

DAYS = 7


def overview(conn: Connection, establishment_id: str) -> Row:
    roles = conn.execute(
        "SELECT role, COUNT(*) AS n FROM users WHERE establishment_id = %s GROUP BY role", (establishment_id,)
    ).fetchall()
    activity = conn.execute(
        "SELECT d::date AS day, COUNT(m.id) AS n"
        " FROM generate_series(current_date - %(span)s, current_date, interval '1 day') d"
        " LEFT JOIN conversations c ON c.establishment_id = %(establishment)s"
        " LEFT JOIN messages m ON m.conversation_id = c.id AND m.created_at::date = d::date"
        " GROUP BY d ORDER BY d",
        {"establishment": establishment_id, "span": DAYS - 1},
    ).fetchall()
    totals = conn.execute(
        "SELECT"
        " (SELECT COUNT(*) FROM conversations WHERE establishment_id = %(e)s AND kind = 'group') AS groups,"
        " (SELECT COUNT(DISTINCT m.author_id) FROM messages m JOIN conversations c ON c.id = m.conversation_id"
        "   WHERE c.establishment_id = %(e)s AND m.created_at > now() - interval '7 days') AS active,"
        " (SELECT COUNT(*) FROM announcements WHERE establishment_id = %(e)s) AS announcements,"
        " (SELECT COUNT(*) FROM reports WHERE establishment_id = %(e)s AND status = 'ouvert') AS reports,"
        " (SELECT COUNT(*) FROM push_subscriptions p JOIN users u ON u.id = p.user_id"
        "   WHERE u.establishment_id = %(e)s) AS devices",
        {"e": establishment_id},
    ).fetchone()
    assert totals is not None
    return {
        "roles": {row["role"]: row["n"] for row in roles},
        "activite": [{"jour": row["day"].isoformat(), "messages": row["n"]} for row in activity],
        "groupes": totals["groups"],
        "actifs7j": totals["active"],
        "annonces": totals["announcements"],
        "appareils": totals["devices"],
        "signalements": totals["reports"],
    }
