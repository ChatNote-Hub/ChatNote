from __future__ import annotations

from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import CurrentUser, current_user, get_registry
from app.services import demo_timetable, pronote
from app.services.pronote import PronoteRegistry, PronoteUnavailable

router = APIRouter(prefix="/timetable", tags=["timetable"])


def _monday(day: date) -> date:
    return day - timedelta(days=day.weekday())


@router.get("")
def timetable(
    start: date | None = Query(default=None),
    days: int = Query(default=7, ge=1, le=31),
    user: CurrentUser = Depends(current_user),
    registry: PronoteRegistry = Depends(get_registry),
) -> dict:
    first_day = start or _monday(date.today())
    if user["provider"] == "demo":
        source = "demo"
        jours = demo_timetable.build(first_day, days) if user["role"] == "eleve" else []
    else:
        identity = registry.get(user["token_hash"])
        if identity is None:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "La session PRONOTE a expiré, reconnectez-vous pour voir l'emploi du temps.",
            )
        try:
            jours = pronote.timetable(identity, first_day, days)
        except PronoteUnavailable as exc:
            raise HTTPException(status.HTTP_502_BAD_GATEWAY, "PRONOTE est injoignable pour le moment.") from exc
        source = "pronote"
    return {"source": source, "debut": first_day.isoformat(), "jours": jours}
