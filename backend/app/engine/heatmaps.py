"""Where a player was on the field during a match: a heat map.

A grid of COLS columns along the length (x, the club attacking towards 100)
by ROWS rows across the width (y, 0 on the left of the club's attack, 100 on
its right), each cell the number of position samples that fell in it.

An engine that reads the footage fills the same grid from the tracks of the
players (one position per player per sampled frame). The simulated engine
draws it here, from the role of the player (`ROLES`), the minutes played, a
drift of the day, and the player's own events of the match.

The draw has a random generator of its own, seeded by the match and the
player: it does not touch the draw of the match (engine/simulated.py), whose
ratings and statistics stay exactly what they were.
"""

import random
from dataclasses import dataclass

from app.core.sports import Sport

COLS = 20
ROWS = 12
# Position samples of a player on the field for a whole match.
SAMPLES = 600

# The share of the samples that is not the role: anywhere on the field, and
# around the player's own events.
NOISE = 0.05
EVENTS = 0.06


@dataclass(frozen=True)
class Blob:
    """A 2-D Gaussian on the field: its centre, its spread, its weight."""

    x: float
    y: float
    sx: float
    sy: float
    weight: float = 1.0


# Where each role spends its match: the main blob first, then the smaller
# ones (overlaps, pressing, the defence of set pieces, the other half).
# Per sport, per position key, and per variant for the positions played on a
# side or as a speciality. A side is written for the left; "right" is the same
# mirrored across the width (y -> 100 - y).
ROLES: dict[str, dict[str, tuple[Blob, ...]]] = {
    "football": {
        # In his box, sometimes out to sweep and to restart.
        "GK": (Blob(6, 50, 3.5, 9), Blob(15, 50, 4, 14, 0.12)),
        # In front of his box, up to the halfway line to build, up to the
        # other box for the corners.
        "CB": (Blob(24, 36, 8, 9), Blob(42, 40, 9, 12, 0.22), Blob(90, 46, 3, 8, 0.05)),
        # The whole flank, overlapping high, tucking in to defend.
        "FB": (Blob(42, 8, 20, 5.5), Blob(76, 9, 9, 6, 0.24), Blob(20, 24, 7, 8, 0.12)),
        # In front of the defence, dropping between the centre-backs.
        "DM": (Blob(38, 50, 10, 15), Blob(24, 50, 6, 12, 0.18)),
        # Box to box, both sides.
        "CM": (Blob(50, 50, 15, 18), Blob(72, 42, 9, 14, 0.18), Blob(30, 55, 8, 12, 0.12)),
        # Between the lines, into the box.
        "AM": (Blob(68, 50, 10, 17), Blob(83, 50, 6, 11, 0.22), Blob(52, 50, 8, 15, 0.12)),
        # High on the touchline, cutting inside, tracking back.
        "W": (Blob(72, 9, 13, 6.5), Blob(86, 30, 6, 9, 0.22), Blob(42, 12, 10, 7, 0.12)),
        # Across the width near the box, dropping deep and pressing.
        "ST": (Blob(82, 50, 8, 20), Blob(62, 50, 9, 15, 0.22), Blob(89, 50, 3, 9, 0.12)),
    },
    "basketball": {
        # Both halves: the attack runs through him, he picks up the ball in
        # defence, and he brings it up the court.
        "PG": (Blob(72, 50, 8, 18), Blob(28, 50, 8, 18, 0.7), Blob(50, 50, 9, 20, 0.35)),
        "SG": (Blob(80, 50, 9, 30), Blob(22, 50, 9, 26, 0.65), Blob(52, 50, 10, 24, 0.2)),
        "SF": (Blob(84, 50, 8, 32), Blob(18, 50, 8, 28, 0.65), Blob(52, 50, 10, 24, 0.18)),
        "PF": (Blob(88, 46, 5, 17), Blob(11, 52, 5, 17, 0.7), Blob(76, 50, 6, 24, 0.2)),
        # The paint, at both ends.
        "C": (Blob(92, 50, 3.5, 11), Blob(8, 50, 3.5, 11, 0.75), Blob(82, 50, 5, 16, 0.15)),
    },
    "handball": {
        # The 6 m line meets the middle of the court at x 20 (own goal) and
        # x 80 (the other goal), the 9 m line at 30 and 70.
        # On his line, out to start a fast break.
        "GK": (Blob(4, 50, 2.5, 10), Blob(11, 50, 3.5, 13, 0.1)),
        # In the corner, back to defend his side of the 6 m line, up the
        # flank on the fast break.
        "W": (Blob(89, 7, 6, 5), Blob(17, 12, 4, 6, 0.55), Blob(55, 8, 15, 6, 0.22)),
        # Between the 9 m and the 6 m lines, back on his own 6 m line.
        "B": (Blob(72, 28, 6, 11), Blob(23, 32, 4, 9, 0.6), Blob(79, 32, 3, 8, 0.12)),
        "CB": (Blob(70, 50, 6.5, 14), Blob(25, 50, 4.5, 10, 0.6), Blob(78, 50, 3, 10, 0.12)),
        # Against the 6 m line in attack, in the heart of the defence.
        "P": (Blob(77.5, 50, 2.2, 14), Blob(22.5, 50, 2.5, 10, 0.6), Blob(72, 50, 4, 18, 0.12)),
    },
    "rugby": {
        # Rucks, mauls and scrums, near the ball; the loosehead on the left
        # of the scrum, the tighthead on the right.
        "PR:loosehead": (Blob(48, 43, 16, 14), Blob(30, 46, 9, 14, 0.25)),
        "PR:tighthead": (Blob(48, 57, 16, 14), Blob(30, 54, 9, 14, 0.25)),
        # Every lineout throw, on both touchlines.
        "HK": (Blob(48, 50, 16, 15), Blob(50, 4, 18, 3, 0.16), Blob(50, 96, 18, 3, 0.16)),
        "LK": (Blob(48, 50, 16, 15), Blob(50, 9, 18, 4, 0.12), Blob(50, 91, 18, 4, 0.12)),
        # The blindside on the short side, the openside everywhere the ball is.
        "FL:blindside": (Blob(50, 34, 17, 16), Blob(32, 40, 9, 14, 0.25)),
        "FL:openside": (Blob(54, 58, 20, 22), Blob(34, 50, 10, 20, 0.3)),
        "N8": (Blob(50, 50, 17, 16), Blob(66, 50, 10, 14, 0.25)),
        # Behind every breakdown.
        "SH": (Blob(52, 50, 19, 18), Blob(70, 50, 10, 15, 0.2)),
        # A step behind the line, kicking from his own half.
        "FH": (Blob(46, 50, 15, 14), Blob(24, 50, 8, 14, 0.2)),
        "CE:inside": (Blob(52, 40, 16, 12), Blob(32, 42, 9, 12, 0.22)),
        "CE:outside": (Blob(55, 64, 17, 13), Blob(32, 62, 9, 12, 0.22)),
        # Wide on his touchline, back in the field to cover the kicks.
        "WG": (Blob(56, 6, 21, 5), Blob(20, 14, 8, 9, 0.18), Blob(84, 14, 6, 8, 0.1)),
        # The last line, up the field on the counter.
        "FB": (Blob(24, 50, 10, 22), Blob(62, 50, 16, 22, 0.32)),
    },
}


def role_of(sport_key: str, position_key: str, variant_key: str | None) -> tuple[Blob, ...]:
    """The blobs of a role, on its side: what `ROLES` says for this position
    and variant, mirrored for the right."""
    table = ROLES.get(sport_key, ROLES["football"])
    blobs = table.get(f"{position_key}:{variant_key}") or table.get(position_key)
    if blobs is None:
        blobs = next(iter(table.values()))
    if variant_key == "right":
        blobs = tuple(Blob(b.x, 100 - b.y, b.sx, b.sy, b.weight) for b in blobs)
    return blobs


def _reflect(value: float) -> float:
    """Back on the field: a sample beyond a line is folded back over it."""
    if value < 0:
        value = -value
    if value > 100:
        value = 200 - value
    return min(99.999, max(0.0, value))


def empty_grid() -> list[list[int]]:
    return [[0] * COLS for _ in range(ROWS)]


def draw(
    sport: Sport,
    position_key: str,
    variant_key: str | None,
    match_id: int,
    player_id: int,
    minutes: int,
    events: list[tuple[float, float]],
) -> list[list[int]]:
    """The heat map of a player in a match: ROWS x COLS counts of samples."""
    # The drift of the team on that day (the opponent pushes it back or lets
    # it play high), the same for every player of the match.
    team = random.Random(match_id * 104729 + 911)
    team_dx = team.gauss(0, 2.5)
    team_dy = team.gauss(0, 2.0)
    # The drift of the player: his form, the side the play went to.
    rng = random.Random(match_id * 1_000_003 + player_id * 7919 + 4242)
    dx = team_dx + rng.gauss(0, 2.5)
    dy = team_dy + rng.gauss(0, 3)
    spread = max(0.75, min(1.3, rng.gauss(1.0, 0.1)))

    blobs = role_of(sport.key, position_key, variant_key)
    weights = [
        blob.weight * (1.0 if i == 0 else rng.uniform(0.7, 1.3)) for i, blob in enumerate(blobs)
    ]
    total = sum(weights)
    share = minutes / sport.minutes
    samples = max(40, round(SAMPLES * share))

    grid = empty_grid()
    for _ in range(samples):
        pick = rng.random()
        if pick < NOISE:
            x, y = rng.uniform(0, 100), rng.uniform(0, 100)
        elif pick < NOISE + EVENTS and events:
            ex, ey = events[rng.randrange(len(events))]
            x, y = rng.gauss(ex, 4), rng.gauss(ey, 5)
        else:
            mark = rng.random() * total
            blob = blobs[-1]
            for candidate, weight in zip(blobs, weights, strict=True):
                if mark < weight:
                    blob = candidate
                    break
                mark -= weight
            # A role pinned to a line (a keeper, a pivot) drifts less than
            # one that roams.
            x = rng.gauss(blob.x + dx * min(1.0, blob.sx / 6), blob.sx * spread)
            y = rng.gauss(blob.y + dy * min(1.0, blob.sy / 6), blob.sy * spread)
        column = int(_reflect(x) / 100 * COLS)
        row = int(_reflect(y) / 100 * ROWS)
        grid[row][column] += 1
    return grid


def normalise(grid: list[list[float]] | None) -> list[list[float]]:
    """The grid as the interface reads it: the hottest cell at 1. An empty
    or missing grid is all zeros."""
    if not grid:
        return [[0.0] * COLS for _ in range(ROWS)]
    hottest = max((max(row) for row in grid if row), default=0)
    if hottest <= 0:
        return [[0.0] * len(row) for row in grid]
    return [[round(cell / hottest, 3) for cell in row] for row in grid]


def add(total: list[list[float]], grid: list[list[float]] | None) -> list[list[float]]:
    """Two grids summed, cell by cell (a missing grid adds nothing)."""
    if not grid or len(grid) != ROWS:
        return total
    return [
        [a + b for a, b in zip(row_a, row_b, strict=False)]
        for row_a, row_b in zip(total, grid, strict=False)
    ]
