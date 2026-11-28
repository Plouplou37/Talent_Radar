from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import Access, get_access, get_db
from app.core.exceptions import PaymentRequiredError
from app.services import clubs

router = APIRouter()


@router.get("")
def list_clubs(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    return clubs.list_clubs(db)


@router.get("/{club_id}")
def get_club(
    club_id: int, access: Access = Depends(get_access), db: Session = Depends(get_db)
) -> dict[str, Any]:
    # A club page lists its squad by name.
    if access.anonymous:
        raise PaymentRequiredError("Club pages name the players: they are part of Scout Pro")
    return clubs.get_club(db, club_id)
