"""The figures and the lists of the home page."""

from typing import TYPE_CHECKING, Any

from sqlalchemy import func
from sqlalchemy.orm import Session
from sqlmodel import col, select

from app.models import Club, Match, MatchEvent, Player, PlayerCard
from app.models.match import ANALYSED
from app.services.matches import list_matches
from app.services.players import list_players

if TYPE_CHECKING:
    from app.api.deps import Access


def _count(db: Session, query: Any) -> int:
    return int(db.scalar(query) or 0)


def get_overview(
    db: Session, *, anonymous: bool = False, access: "Access | None" = None
) -> dict[str, Any]:
    """The home page. With `access`, the players are named or anonymous per
    club as that viewer reads them (app/api/deps.py); without, `anonymous`
    holds for all of them."""
    if access is not None:
        anonymous = access.anonymous
    counts = {
        # The players a viewer can find: those with a card who show their
        # profile, the count of Discover without a filter.
        "players": _count(
            db,
            select(func.count())
            .select_from(PlayerCard)
            .join(Player, col(Player.id) == col(PlayerCard.player_id))
            .where(col(PlayerCard.matches) > 0, col(Player.visible) == True),
        ),
        "clubs": _count(db, select(func.count()).select_from(Club)),
        "matches": _count(
            db, select(func.count()).select_from(Match).where(col(Match.status) == ANALYSED)
        ),
        "events": _count(db, select(func.count()).select_from(MatchEvent)),
        "sports": _count(db, select(func.count(func.distinct(col(Club.sport))))),
    }
    return {
        "counts": counts,
        "top": list_players(db, sort="overall", limit=8, anonymous=anonymous, access=access),
        "rising": list_players(db, sort="rising", limit=4, anonymous=anonymous, access=access),
        "recent_matches": _recent_matches(db, anonymous, access),
    }


def _recent_matches(db: Session, anonymous: bool, access: "Access | None") -> list[dict[str, Any]]:
    """A match names its club and its players: none for a free recruiter, the
    own club's only for a club or a player."""
    if not anonymous:
        return list_matches(db, status=ANALYSED, limit=5)
    if access is not None and access.own_club_id is not None:
        return list_matches(db, club_id=access.own_club_id, status=ANALYSED, limit=5)
    return []
