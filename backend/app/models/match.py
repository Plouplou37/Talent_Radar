from datetime import date, datetime
from typing import Any

from sqlmodel import Field, SQLModel

from app.models.base import json_field, now

# Match.status
UPLOADED = "uploaded"
PROCESSING = "processing"
ANALYSED = "analysed"
FAILED = "failed"


class Match(SQLModel, table=True):
    __tablename__ = "matches"

    id: int | None = Field(default=None, primary_key=True)
    club_id: int = Field(foreign_key="clubs.id", index=True)
    sport: str = Field(index=True, max_length=30)
    opponent: str = Field(max_length=120)
    match_date: date
    competition: str = Field(default="League", max_length=80)
    home: bool = True
    status: str = Field(default=UPLOADED, max_length=20)
    score_for: int | None = None
    score_against: int | None = None
    # The footage: the file kept in the upload folder, and the name it had.
    video_file: str | None = Field(default=None, max_length=80)
    video_name: str | None = Field(default=None, max_length=200)
    video_size: int | None = None
    # Who sent it: "club" or "player".
    uploaded_by: str = Field(default="club", max_length=20)
    created_at: datetime = Field(default_factory=now)


class AnalysisRun(SQLModel, table=True):
    """One analysis of a match, stage by stage."""

    __tablename__ = "analysis_runs"

    id: int | None = Field(default=None, primary_key=True)
    match_id: int = Field(foreign_key="matches.id", index=True, unique=True)
    status: str = Field(default=PROCESSING, max_length=20)
    engine: str = Field(max_length=40)
    # [{key, label, status: pending|running|done, detail}]
    stages: list[dict[str, Any]] = json_field(list)
    progress: int = 0
    started_at: datetime = Field(default_factory=now)
    finished_at: datetime | None = None


class MatchEvent(SQLModel, table=True):
    __tablename__ = "match_events"

    id: int | None = Field(default=None, primary_key=True)
    match_id: int = Field(foreign_key="matches.id", index=True)
    player_id: int = Field(foreign_key="players.id", index=True)
    minute: int
    # Where in the footage, from 0 (start) to 1 (end).
    t: float
    type: str = Field(max_length=30)
    # Where on the field, in percent: x along the length (the club attacks
    # towards 100), y across the width.
    x: float
    y: float
    highlight: bool = False


class PlayerMatchStats(SQLModel, table=True):
    """What a match says of a player, and what it did to the card."""

    __tablename__ = "player_match_stats"

    id: int | None = Field(default=None, primary_key=True)
    match_id: int = Field(foreign_key="matches.id", index=True)
    player_id: int = Field(foreign_key="players.id", index=True)
    minutes: int
    # Out of 10: as measured, then adjusted to the level of the league.
    raw_rating: float
    rating: float
    stats: dict[str, float] = json_field()
    # Attribute key -> rating of this match out of 100, adjusted.
    scores: dict[str, float] = json_field()
    overall_before: float | None = None
    overall_after: float = 0.0
    # Attribute key -> change to the rating shown on the card.
    attribute_delta: dict[str, int] = json_field()
    # Where the player was on the field: rows (across the width) of columns
    # (along the length), each a count of position samples (engine/heatmaps.py).
    heatmap: list[list[int]] = json_field(list)
