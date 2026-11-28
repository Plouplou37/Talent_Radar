"""Matches: the footage sent, the analysis, what it found."""

import shutil
import uuid
from datetime import date
from pathlib import Path, PurePath
from typing import Any, BinaryIO

from sqlalchemy import func
from sqlalchemy.orm import Session
from sqlmodel import col, select

from app.core.config import settings
from app.core.exceptions import (
    ConflictError,
    InvalidRequestError,
    NotFoundError,
    PayloadTooLargeError,
)
from app.core.sports import SPORTS
from app.engine import pipeline
from app.engine.base import get_engine
from app.engine.heatmaps import normalise
from app.models import AnalysisRun, Club, Match, MatchEvent, Player, PlayerCard, PlayerMatchStats
from app.models.match import FAILED, UPLOADED
from app.services.players import club_view, player_view

_CHUNK = 1024 * 1024


def match_view(match: Match, club: Club) -> dict[str, Any]:
    return {
        "id": match.id,
        "club": club_view(club),
        "sport": match.sport,
        "sport_name": SPORTS[match.sport].name,
        "opponent": match.opponent,
        "date": match.match_date.isoformat(),
        "competition": match.competition,
        "home": match.home,
        "status": match.status,
        "score_for": match.score_for,
        "score_against": match.score_against,
        "has_video": match.video_file is not None,
        "video_name": match.video_name,
        "video_size": match.video_size,
        "uploaded_by": match.uploaded_by,
        "minutes": SPORTS[match.sport].minutes,
    }


def run_view(run: AnalysisRun | None) -> dict[str, Any] | None:
    if run is None:
        return None
    engine = get_engine()
    return {
        "status": run.status,
        "engine": run.engine,
        "simulated": engine.simulated,
        "stages": run.stages,
        "progress": run.progress,
        "started_at": run.started_at.isoformat(),
        "finished_at": run.finished_at.isoformat() if run.finished_at else None,
    }


def get_match(db: Session, match_id: int) -> tuple[Match, Club]:
    match = db.get(Match, match_id)
    if match is None:
        raise NotFoundError("Match not found")
    club = db.get(Club, match.club_id)
    if club is None:
        raise NotFoundError("Match not found")
    return match, club


def list_matches(
    db: Session, club_id: int | None = None, status: str | None = None, limit: int = 60
) -> list[dict[str, Any]]:
    events = (
        select(col(MatchEvent.match_id), func.count().label("events"))
        .group_by(col(MatchEvent.match_id))
        .subquery()
    )
    query = (
        select(Match, Club, events.c.events)
        .join(Club, col(Club.id) == col(Match.club_id))
        .outerjoin(events, events.c.match_id == col(Match.id))
    )
    if club_id:
        query = query.where(col(Match.club_id) == club_id)
    if status:
        query = query.where(col(Match.status) == status)
    rows = db.execute(
        query.order_by(col(Match.match_date).desc(), col(Match.id).desc()).limit(limit)
    ).all()
    return [{**match_view(match, club), "events": count or 0} for match, club, count in rows]


def _store_video(source: BinaryIO, filename: str) -> tuple[str, int]:
    """Copy the footage to the upload folder, under a name of our own.
    Returns that name and the size."""
    extension = PurePath(filename).suffix.lower().lstrip(".")
    if extension not in settings.allowed_video_extensions:
        allowed = ", ".join(sorted(settings.allowed_video_extensions))
        raise InvalidRequestError(f"This file is not a video we read. Accepted: {allowed}")
    stored = f"{uuid.uuid4().hex}.{extension}"
    target = settings.upload_path / stored
    size = 0
    try:
        with target.open("wb") as out:
            while chunk := source.read(_CHUNK):
                size += len(chunk)
                if size > settings.max_upload_size:
                    raise PayloadTooLargeError(
                        f"This video is over the limit of {settings.max_upload_mb} MB"
                    )
                out.write(chunk)
    except Exception:
        target.unlink(missing_ok=True)
        raise
    if size == 0:
        target.unlink(missing_ok=True)
        raise InvalidRequestError("This video file is empty")
    return stored, size


def create_match(
    db: Session,
    *,
    club_id: int,
    opponent: str,
    match_date: date,
    competition: str,
    home: bool,
    uploaded_by: str,
    video: BinaryIO | None,
    video_name: str | None,
) -> dict[str, Any]:
    club = db.get(Club, club_id)
    if club is None:
        raise NotFoundError("Club not found")
    opponent = opponent.strip()
    if not opponent:
        raise InvalidRequestError("Name the opponent of this match")
    if match_date > date.today():
        raise InvalidRequestError("This match has not been played yet")

    stored, size = (None, None)
    if video is not None and video_name:
        stored, size = _store_video(video, video_name)
    match = Match(
        club_id=club_id,
        sport=club.sport,
        opponent=opponent[:120],
        match_date=match_date,
        competition=(competition.strip() or "League")[:80],
        home=home,
        uploaded_by=uploaded_by if uploaded_by in ("club", "player") else "club",
        video_file=stored,
        video_name=PurePath(video_name).name[:200] if stored and video_name else None,
        video_size=size,
    )
    db.add(match)
    db.commit()
    return match_view(match, club)


def start_analysis(db: Session, match_id: int) -> dict[str, Any]:
    """Mark the match as being analysed. The caller then runs the pipeline in
    the background."""
    match, club = get_match(db, match_id)
    if match.status not in (UPLOADED, FAILED):
        raise ConflictError("This match is already analysed, or being analysed")
    squad = db.scalar(select(func.count()).select_from(Player).where(Player.club_id == club.id))
    if not squad:
        raise InvalidRequestError("This club has no player yet: add its squad first")
    run = pipeline.start_run(db, match)
    return {"match": match_view(match, club), "run": run_view(run)}


def get_detail(db: Session, match_id: int) -> dict[str, Any]:
    match, club = get_match(db, match_id)
    sport = SPORTS[match.sport]
    labels = {event.key: event.label for event in sport.events}
    run = db.scalars(select(AnalysisRun).where(AnalysisRun.match_id == match_id)).first()

    rows = db.execute(
        select(PlayerMatchStats, Player, PlayerCard)
        .join(Player, col(Player.id) == col(PlayerMatchStats.player_id))
        .outerjoin(PlayerCard, col(PlayerCard.player_id) == col(Player.id))
        .where(col(PlayerMatchStats.match_id) == match_id)
        .order_by(col(PlayerMatchStats.rating).desc(), col(Player.id))
    ).all()
    names = {player.id: f"{player.first_name} {player.last_name}" for _, player, _ in rows}
    players = [
        {
            "player": player_view(player, club, card),
            "minutes": stats.minutes,
            "rating": stats.rating,
            "raw_rating": stats.raw_rating,
            "stats": stats.stats,
            "scores": stats.scores,
            "overall_before": (
                round(stats.overall_before) if stats.overall_before is not None else None
            ),
            "overall_after": round(stats.overall_after),
            "delta": (
                round(stats.overall_after) - round(stats.overall_before)
                if stats.overall_before is not None
                else None
            ),
            "attribute_delta": stats.attribute_delta,
            # Where the player was on the field, the hottest cell at 1.
            "heatmap": normalise(stats.heatmap),
        }
        for stats, player, card in rows
    ]
    events = [
        {
            "id": event.id,
            "player_id": event.player_id,
            "player_name": names.get(event.player_id, ""),
            "minute": event.minute,
            "t": event.t,
            "type": event.type,
            "label": labels.get(event.type, event.type),
            "x": event.x,
            "y": event.y,
            "highlight": event.highlight,
        }
        for event in db.scalars(
            select(MatchEvent)
            .where(col(MatchEvent.match_id) == match_id)
            .order_by(col(MatchEvent.minute), col(MatchEvent.id))
        ).all()
    ]
    return {
        "match": match_view(match, club),
        "run": run_view(run),
        "players": players,
        "events": events,
    }


def video_path(db: Session, match_id: int) -> Path:
    match, _ = get_match(db, match_id)
    if not match.video_file:
        raise NotFoundError("This match has no footage")
    path = settings.upload_path / match.video_file
    if not path.is_file():
        raise NotFoundError("This match has no footage")
    return path


def clear_uploads() -> None:
    """Remove the footage kept, with the demo data it belonged to."""
    shutil.rmtree(settings.upload_path, ignore_errors=True)
