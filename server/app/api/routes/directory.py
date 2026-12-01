from __future__ import annotations

from fastapi import APIRouter, Depends
from psycopg import Connection

from app.api.deps import CurrentUser, current_user, get_conn
from app.repositories import users

router = APIRouter(prefix="/directory", tags=["directory"])


@router.get("")
def directory(
    user: CurrentUser = Depends(current_user), conn: Connection = Depends(get_conn, scope="function")
) -> list[dict]:
    return [users.to_public(row) for row in users.list_all(conn, user["establishment_id"]) if row["id"] != user["id"]]
