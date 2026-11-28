from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import Access, get_access, get_db, optional_int
from app.services import players

router = APIRouter()


class VisibilityIn(BaseModel):
    visible: bool


@router.get("")
def list_players(
    sport: str | None = None,
    position: str | None = None,
    club_id: str | None = None,
    region: str | None = None,
    q: str | None = None,
    min_overall: str | None = None,
    max_age: str | None = None,
    sort: str = "overall",
    profile: str | None = None,
    attrs: str | None = None,
    limit: str | None = None,
    access: Access = Depends(get_access),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    club = optional_int(club_id, low=1)
    return players.list_players(
        db,
        sport=sport or None,
        position=position or None,
        club_id=club,
        region=region or None,
        q=q,
        min_overall=optional_int(min_overall, low=0, high=100),
        max_age=optional_int(max_age, low=5, high=80),
        sort=sort,
        # A kind of player (`defensive`...), and minimums on the attributes
        # of the card: `attrs=defending:70,speed:65`.
        profile=profile or None,
        attribute_minimums=players.parse_attribute_minimums(attrs),
        # A squad is read whole by its club and its players; recruiters and
        # other clubs never see a profile its player does not show.
        include_hidden=club is not None and access.owns(club),
        # Named or anonymous per player: see app/api/deps.py.
        access=access,
        limit=optional_int(limit, low=1, high=300) or 120,
    )


@router.get("/{player_id}")
def get_player(
    player_id: int, access: Access = Depends(get_access), db: Session = Depends(get_db)
) -> dict[str, Any]:
    return players.get_profile(db, player_id, access=access)


@router.patch("/{player_id}/visibility")
def set_visibility(
    player_id: int, body: VisibilityIn, db: Session = Depends(get_db)
) -> dict[str, Any]:
    return players.set_visibility(db, player_id, body.visible)
