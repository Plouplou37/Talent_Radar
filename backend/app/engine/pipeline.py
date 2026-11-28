"""The analysis of a match, stage by stage, down to the cards.

The engine (engine/base.py) measures the match; the rest is here and does not
depend on it: the adjustment to the level of the league, the update of the
cards (engine/ratings.py), their history.

A run started from the interface takes a few seconds per stage, for the
interface to show each of them (`ANALYSIS_STAGE_SECONDS`). The demo data and
the tests run the same code without the pauses.
"""

import logging
import time
from copy import deepcopy
from datetime import date
from typing import Any

from sqlalchemy.orm import Session
from sqlmodel import select

from app.core.config import settings
from app.core.database import SessionLocal
from app.core.sports import SPORTS
from app.engine import ratings
from app.engine.base import AnalysisOutput, get_engine
from app.models import (
    AnalysisRun,
    CardSnapshot,
    Club,
    Match,
    MatchEvent,
    Player,
    PlayerCard,
    PlayerMatchStats,
)
from app.models.base import now
from app.models.match import ANALYSED, FAILED, PROCESSING

logger = logging.getLogger(__name__)

STAGES = (
    ("ingest", "Ingesting footage"),
    ("detect", "Detecting players and ball"),
    ("track", "Tracking and identifying players"),
    ("events", "Recognising match events"),
    ("stats", "Extracting player statistics"),
    ("calibrate", "Adjusting to the level of the league"),
    ("cards", "Updating player cards"),
)


def start_run(db: Session, match: Match) -> AnalysisRun:
    """The run of a match, all stages pending. Replaces an earlier one."""
    earlier = db.scalars(select(AnalysisRun).where(AnalysisRun.match_id == match.id)).first()
    if earlier is not None:
        db.delete(earlier)
        db.flush()
    run = AnalysisRun(
        match_id=match.id or 0,
        engine=get_engine().name,
        stages=[
            {"key": key, "label": label, "status": "pending", "detail": ""} for key, label in STAGES
        ],
    )
    match.status = PROCESSING
    db.add(run)
    db.commit()
    return run


def run_in_background(match_id: int) -> None:
    """The background task of the upload route: a session of its own."""
    db = SessionLocal()
    try:
        match = db.get(Match, match_id)
        if match is not None:
            analyse(db, match, pause=settings.analysis_stage_seconds)
    finally:
        db.close()


def analyse(db: Session, match: Match, *, pause: float = 0.0) -> None:
    run = db.scalars(select(AnalysisRun).where(AnalysisRun.match_id == match.id)).first()
    if run is None:
        run = start_run(db, match)
    try:
        _execute(db, match, run, pause)
    except Exception:
        logger.exception("Analysis of match %s failed", match.id)
        db.rollback()
        run.status = FAILED
        match.status = FAILED
        run.finished_at = now()
        db.commit()


def _execute(db: Session, match: Match, run: AnalysisRun, pause: float) -> None:
    club = db.get(Club, match.club_id)
    if club is None:
        raise ValueError("match without a club")
    sport = SPORTS[match.sport]
    squad = list(
        db.scalars(select(Player).where(Player.club_id == club.id).order_by(Player.id)).all()
    )
    output = get_engine().analyse(db, match, club, squad)
    highlights = sum(1 for e in output.events if e.highlight)
    footage = "sample footage, "
    if match.video_size:
        megabytes = match.video_size / 1_048_576
        # A short clip is not "0 MB".
        footage = (
            f"{megabytes:.0f} MB received, "
            if megabytes >= 10
            else f"{megabytes:.1f} MB received, "
        )
    details = {
        "ingest": f"{footage}{output.frames:,} frames",
        "detect": f"{len(output.players)} players and the ball, in {output.frames_sampled:,} frames",
        "track": f"{len(output.players)} of {len(output.players)} tracks matched to the squad list",
        "events": f"{len(output.events)} events, {highlights} highlights",
        "stats": f"{output.data_points:,} data points for {len(output.players)} players",
        "calibrate": f"{club.level}, coefficient x{club.level_coef:.2f}",
        "cards": f"{len(output.players)} cards updated",
    }

    # With a pause, each stage is saved as it starts and as it ends, for the
    # interface to follow. Without one (demo data, tests), once at the end.
    stages = deepcopy(run.stages)
    for index, stage in enumerate(stages):
        if pause:
            stage["status"] = "running"
            _save_stages(db, run, stages, index)
            time.sleep(pause)
        if stage["key"] == "cards":
            _store(db, match, club, output)
        stage["status"] = "done"
        stage["detail"] = details[stage["key"]]
        if pause:
            _save_stages(db, run, stages, index + 1)

    run.stages = deepcopy(stages)
    run.progress = 100
    match.score_for = output.score_for
    match.score_against = output.score_against
    match.status = ANALYSED
    run.status = ANALYSED
    run.finished_at = now()
    db.commit()
    logger.info("Match %s analysed: %s events (%s)", match.id, len(output.events), sport.key)


def _save_stages(db: Session, run: AnalysisRun, stages: list[dict[str, Any]], done: int) -> None:
    run.stages = deepcopy(stages)
    run.progress = round(100 * done / len(stages))
    db.commit()


def _age(player: Player, on: date) -> int:
    born = player.birth_date
    return on.year - born.year - ((on.month, on.day) < (born.month, born.day))


def _store(db: Session, match: Match, club: Club, output: AnalysisOutput) -> None:
    """The events, the statistics of each player, and the cards they change."""
    sport = SPORTS[match.sport]
    match_id = match.id or 0
    for event in output.events:
        db.add(
            MatchEvent(
                match_id=match_id,
                player_id=event.player_id,
                minute=event.minute,
                t=round(min(0.98, event.minute / sport.minutes), 4),
                type=event.type,
                x=event.x,
                y=event.y,
                highlight=event.highlight,
            )
        )

    for measured in output.players:
        player = db.get(Player, measured.player_id)
        if player is None:
            continue
        weights = sport.weights(player.position)
        # The level of the league: a great match in a weak league counts less.
        adjusted = {
            key: round(min(99.0, raw * club.level_coef), 1) for key, raw in measured.scores.items()
        }
        share = measured.minutes / sport.minutes

        card = db.get(PlayerCard, player.id)
        if card is None:
            card = PlayerCard(player_id=player.id or 0)
            db.add(card)
        before_attributes = dict(card.attributes)
        before_overall = card.overall if card.matches else None

        card.attributes = ratings.apply_match(before_attributes, card.matches, adjusted, share)
        card.overall = ratings.overall(card.attributes, weights)
        card.matches += 1
        card.delta = (
            round(card.overall) - round(before_overall) if before_overall is not None else 0
        )
        card.tier = ratings.tier(card.overall)
        history = list(
            db.scalars(
                select(CardSnapshot.overall)
                .where(CardSnapshot.player_id == player.id)
                .order_by(CardSnapshot.match_date, CardSnapshot.id)
            ).all()
        )
        card.potential = ratings.potential(
            card.overall, _age(player, match.match_date), [*history, card.overall]
        )
        card.updated_at = now()

        db.add(
            CardSnapshot(
                player_id=player.id or 0,
                match_id=match_id,
                match_date=match.match_date,
                overall=card.overall,
                attributes=dict(card.attributes),
            )
        )
        db.add(
            PlayerMatchStats(
                match_id=match_id,
                player_id=player.id or 0,
                minutes=measured.minutes,
                raw_rating=round(ratings.overall(measured.scores, weights) / 10, 1),
                rating=round(ratings.overall(adjusted, weights) / 10, 1),
                stats=measured.stats,
                scores=adjusted,
                overall_before=before_overall,
                overall_after=card.overall,
                attribute_delta={
                    key: round(value) - round(before_attributes[key])
                    for key, value in card.attributes.items()
                    if key in before_attributes
                },
                heatmap=measured.heatmap,
            )
        )
    db.flush()
