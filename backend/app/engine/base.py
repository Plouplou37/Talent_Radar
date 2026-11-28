"""What an analysis engine is: footage and a squad list in, events and player
statistics out.

The pipeline (engine/pipeline.py) knows this interface only. Today's engine is
the simulated one (engine/simulated.py); an engine that reads the footage
implements the same `analyse` and replaces it in `get_engine`.
"""

from dataclasses import dataclass, field
from typing import Protocol

from sqlalchemy.orm import Session

from app.models import Club, Match, Player


@dataclass
class EventOut:
    player_id: int
    minute: int
    type: str
    x: float
    y: float
    highlight: bool


@dataclass
class PlayerOut:
    player_id: int
    minutes: int
    stats: dict[str, float]
    # Attribute key -> rating of the match out of 100, as measured against
    # the opposition met: the pipeline adjusts it to the level of the league.
    scores: dict[str, float]
    # Where the player was on the field: rows across the width by columns
    # along the length (engine/heatmaps.py), each cell a count of position
    # samples. An engine that reads the footage fills it from the player's
    # track, one position per sampled frame; the simulated one draws it.
    heatmap: list[list[int]] = field(default_factory=list)


@dataclass
class AnalysisOutput:
    score_for: int
    score_against: int
    players: list[PlayerOut] = field(default_factory=list)
    events: list[EventOut] = field(default_factory=list)
    frames: int = 0
    frames_sampled: int = 0
    data_points: int = 0


class AnalysisEngine(Protocol):
    name: str
    # True when the output is drawn, not read from the footage: the interface
    # says so wherever a result is shown.
    simulated: bool

    def analyse(
        self, db: Session, match: Match, club: Club, squad: list[Player]
    ) -> AnalysisOutput: ...


def get_engine() -> AnalysisEngine:
    from app.engine.simulated import SimulatedEngine

    return SimulatedEngine()
