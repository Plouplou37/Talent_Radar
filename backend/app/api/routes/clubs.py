from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import Access, get_access, get_db
from app.core.exceptions import NotFoundError, PaymentRequiredError
from app.services import clubs

router = APIRouter()

# The list of the clubs, with their region and their category, would put a
# name on an anonymous card (one club per region): it is part of Scout Pro.
LIST_LOCKED = "The list of the clubs names them: it is part of Scout Pro"
PAGE_LOCKED = "Club pages name the players: they are part of Scout Pro"
OTHER_CLUB = "This club page is for its own members"


@router.get("")
def list_clubs(
    access: Access = Depends(get_access), db: Session = Depends(get_db)
) -> list[dict[str, Any]]:
    if access.needs_upgrade:
        raise PaymentRequiredError(LIST_LOCKED)
    listed = clubs.list_clubs(db)
    if access.anonymous:
        # A club and its players: their own club only.
        listed = [club for club in listed if access.owns(club["id"])]
    return listed


@router.get("/{club_id}")
def get_club(
    club_id: int, access: Access = Depends(get_access), db: Session = Depends(get_db)
) -> dict[str, Any]:
    # A club page lists its squad by name.
    if access.needs_upgrade:
        raise PaymentRequiredError(PAGE_LOCKED)
    page = clubs.get_club(db, club_id)
    if access.anonymous_for(club_id):
        # Another club's page, for a club or a player: not theirs to read.
        raise NotFoundError(OTHER_CLUB)
    return page
