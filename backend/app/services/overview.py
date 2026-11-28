"""The figures and the lists of the home page."""

from typing import Any

from sqlalchemy import func
from sqlalchemy.orm import Session
from sqlmodel import col, select

from app.models import Club, Match, MatchEvent, PlayerCard
from app.models.match import ANALYSED
from app.services.matches import list_matches
from app.services.players import list_players


def _count(db: Session, query: Any) -> int:
    return int(db.scalar(query) or 0)


def get_overview(db: Session, *, anonymous: bool = False) -> dict[str, Any]:
    counts = {
        "players": _count(
            db, select(func.count()).select_from(PlayerCard).where(col(PlayerCard.matches) > 0)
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
        "top": list_players(db, sort="overall", limit=8, anonymous=anonymous),
        "rising": list_players(db, sort="rising", limit=4, anonymous=anonymous),
        # A match names its club and its players: none for an anonymous reader.
        "recent_matches": [] if anonymous else list_matches(db, status=ANALYSED, limit=5),
    }
