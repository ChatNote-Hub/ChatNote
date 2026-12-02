from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from psycopg import Connection

from app.api.deps import CurrentUser, current_user, get_conn
from app.repositories import messages

router = APIRouter(prefix="/recherche", tags=["search"])


@router.get("")
def search(
    q: str = Query(min_length=2, max_length=100),
    user: CurrentUser = Depends(current_user),
    conn: Connection = Depends(get_conn, scope="function"),
) -> list[dict]:
    return messages.search(conn, user["id"], q.strip())
