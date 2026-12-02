from __future__ import annotations

from fastapi import APIRouter, Depends
from psycopg import Connection

from app.api.deps import CurrentUser, current_user, get_conn
from app.core.roles import can_contact
from app.repositories import families, users

router = APIRouter(prefix="/directory", tags=["directory"])


@router.get("")
def directory(
    user: CurrentUser = Depends(current_user), conn: Connection = Depends(get_conn, scope="function")
) -> list[dict]:
    family = families.family_of(conn, user["id"])
    return [
        users.to_public(row)
        for row in users.list_all(conn, user["establishment_id"])
        if row["id"] != user["id"] and can_contact(user, row, family)
    ]
