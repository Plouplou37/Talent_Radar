"""Clubs and their squads."""

from typing import Any

from sqlalchemy import func
from sqlalchemy.orm import Session
from sqlmodel import col, select

from app.core.exceptions import NotFoundError
from app.core.sports import SPORTS
from app.models import Club, Match, Player, PlayerCard
from app.models.match import ANALYSED
from app.services.matches import list_matches
from app.services.players import club_view, list_players


def persona_club_id(db: Session) -> int | None:
    """The club of the demo's club and player roles: the first of the data set
    (the same rule as `GET /api/meta` personas)."""
    return db.scalar(select(col(Club.id)).order_by(col(Club.id)).limit(1))


def _figures(db: Session) -> dict[int, dict[str, Any]]:
    """Per club: the players, their average rating, the analysed matches."""
    figures: dict[int, dict[str, Any]] = {}
    squads = db.execute(
        select(col(Player.club_id), func.count(), func.avg(col(PlayerCard.overall)))
        .outerjoin(PlayerCard, col(PlayerCard.player_id) == col(Player.id))
        .group_by(col(Player.club_id))
    ).all()
    for club_id, players, average in squads:
        figures[club_id] = {
            "players": players,
            "average_overall": round(average) if average else None,
            "matches": 0,
        }
    matches = db.execute(
        select(col(Match.club_id), func.count())
        .where(col(Match.status) == ANALYSED)
        .group_by(col(Match.club_id))
    ).all()
    for club_id, count in matches:
        figures.setdefault(club_id, {"players": 0, "average_overall": None})["matches"] = count
    return figures


def list_clubs(db: Session) -> list[dict[str, Any]]:
    figures = _figures(db)
    clubs = db.scalars(select(Club).order_by(col(Club.id))).all()
    empty = {"players": 0, "average_overall": None, "matches": 0}
    return [
        {**club_view(club), "sport_name": SPORTS[club.sport].name, **figures.get(club.id, empty)}
        for club in clubs
    ]


def get_club(db: Session, club_id: int) -> dict[str, Any]:
    club = db.get(Club, club_id)
    if club is None:
        raise NotFoundError("Club not found")
    figures = _figures(db).get(club_id, {"players": 0, "average_overall": None, "matches": 0})
    return {
        "club": {**club_view(club), "sport_name": SPORTS[club.sport].name, **figures},
        # The club sees its whole squad, whatever each player shows to recruiters.
        "squad": list_players(db, club_id=club_id, include_hidden=True, limit=60),
        "matches": list_matches(db, club_id=club_id, limit=20),
    }
