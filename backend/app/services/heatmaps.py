"""The heat maps of a player, as the interface reads them: each grid with its
hottest cell at 1 (engine/heatmaps.py makes them)."""

from typing import Any

from app.engine.heatmaps import COLS, ROWS, add, normalise
from app.models import Match, PlayerMatchStats


def profile_heatmaps(
    played: list[tuple[PlayerMatchStats, Match]], *, locked: bool
) -> dict[str, Any]:
    """The season (every analysed match summed) and each match, newest first.

    A locked profile keeps the season, which names no one, and gives no match:
    a match would name its opponent and its date.
    """
    season: list[list[float]] = [[0.0] * COLS for _ in range(ROWS)]
    for row, _ in played:
        season = add(season, row.heatmap)
    matches = [
        {
            "match_id": match.id,
            "date": match.match_date.isoformat(),
            "opponent": match.opponent,
            "grid": normalise(row.heatmap),
        }
        for row, match in reversed(played)
        if row.heatmap
    ]
    return {
        "cols": COLS,
        "rows": ROWS,
        "season": normalise(season),
        "matches": [] if locked else matches,
    }
