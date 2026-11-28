"""The sports the platform knows: the attributes of a card, the positions, the
statistics and the events of a match.

Adding a sport is adding an entry here, and its generator in the simulated
engine (engine/simulated.py). Nothing else names a sport.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Attribute:
    key: str
    label: str
    abbr: str


@dataclass(frozen=True)
class Position:
    key: str
    label: str
    # The line of the position on the field, read by the simulated engine.
    line: str
    # What the overall rating weighs for this position; sums to 1, in the order
    # of the sport's attributes.
    weights: tuple[float, ...]


@dataclass(frozen=True)
class Stat:
    key: str
    label: str
    unit: str = ""
    # Over a season: summed, averaged, or the best match kept.
    agg: str = "sum"
    headline: bool = False


@dataclass(frozen=True)
class Event:
    key: str
    label: str
    # The statistic that counts it: one event per unit, up to `cap` per player.
    stat: str
    # Where it happens: attack, midfield or defence.
    zone: str
    highlight: bool = False
    cap: int = 6


@dataclass(frozen=True)
class Sport:
    key: str
    name: str
    minutes: int
    starters: int
    bench: int
    attributes: tuple[Attribute, ...]
    positions: tuple[Position, ...]
    stats: tuple[Stat, ...]
    events: tuple[Event, ...]
    # The positions of a squad, starters first.
    lineup: tuple[str, ...]

    def position(self, key: str) -> Position:
        for position in self.positions:
            if position.key == key:
                return position
        return self.positions[0]

    def weights(self, position_key: str) -> dict[str, float]:
        position = self.position(position_key)
        return {a.key: w for a, w in zip(self.attributes, position.weights, strict=True)}

    @property
    def attribute_keys(self) -> list[str]:
        return [a.key for a in self.attributes]


FOOTBALL = Sport(
    key="football",
    name="Football",
    minutes=90,
    starters=11,
    bench=4,
    attributes=(
        Attribute("speed", "Speed", "SPD"),
        Attribute("finishing", "Finishing", "FIN"),
        Attribute("vision", "Vision", "VIS"),
        Attribute("technique", "Technique", "TEC"),
        Attribute("defending", "Defending", "DEF"),
        Attribute("stamina", "Stamina", "STA"),
    ),
    positions=(
        Position("GK", "Goalkeeper", "GK", (0.10, 0.00, 0.15, 0.10, 0.55, 0.10)),
        Position("CB", "Centre-back", "DEF", (0.15, 0.03, 0.12, 0.10, 0.45, 0.15)),
        Position("FB", "Full-back", "DEF", (0.22, 0.05, 0.13, 0.15, 0.27, 0.18)),
        Position("DM", "Defensive midfielder", "MID", (0.10, 0.05, 0.22, 0.15, 0.30, 0.18)),
        Position("CM", "Central midfielder", "MID", (0.10, 0.10, 0.28, 0.20, 0.14, 0.18)),
        Position("AM", "Attacking midfielder", "MID", (0.12, 0.20, 0.28, 0.25, 0.03, 0.12)),
        Position("W", "Winger", "ATT", (0.28, 0.20, 0.15, 0.25, 0.02, 0.10)),
        Position("ST", "Striker", "ATT", (0.22, 0.38, 0.10, 0.18, 0.02, 0.10)),
    ),
    stats=(
        Stat("goals", "Goals", headline=True),
        Stat("assists", "Assists", headline=True),
        Stat("shots", "Shots"),
        Stat("shots_on_target", "Shots on target"),
        Stat("key_passes", "Key passes", headline=True),
        Stat("pass_accuracy", "Pass accuracy", "%", agg="avg"),
        Stat("dribbles", "Dribbles won"),
        Stat("tackles", "Tackles won"),
        Stat("interceptions", "Interceptions"),
        Stat("saves", "Saves"),
        Stat("sprints", "Sprints"),
        Stat("distance_km", "Distance", "km", headline=True),
        Stat("top_speed_kmh", "Top speed", "km/h", agg="max", headline=True),
    ),
    events=(
        Event("goal", "Goal", "goals", "attack", highlight=True),
        Event("assist", "Assist", "assists", "attack", highlight=True),
        Event("shot", "Shot", "shots", "attack", cap=4),
        Event("key_pass", "Key pass", "key_passes", "midfield", cap=4),
        Event("dribble", "Dribble won", "dribbles", "midfield", cap=4),
        Event("tackle", "Tackle won", "tackles", "defence", cap=4),
        Event("interception", "Interception", "interceptions", "defence", cap=3),
        Event("save", "Save", "saves", "defence", highlight=True),
    ),
    lineup=(
        "ST", "W", "AM", "CM", "DM", "FB", "CB", "CB", "FB", "W", "GK",
        "ST", "CM", "CB", "W", "GK", "FB", "DM",
    ),
)  # fmt: skip

BASKETBALL = Sport(
    key="basketball",
    name="Basketball",
    minutes=40,
    starters=5,
    bench=5,
    attributes=(
        Attribute("scoring", "Scoring", "SCO"),
        Attribute("playmaking", "Playmaking", "PLY"),
        Attribute("rebounding", "Rebounding", "REB"),
        Attribute("defense", "Defense", "DEF"),
        Attribute("athleticism", "Athleticism", "ATH"),
        Attribute("decision", "Decision making", "DEC"),
    ),
    positions=(
        Position("PG", "Point guard", "GUARD", (0.22, 0.33, 0.03, 0.12, 0.12, 0.18)),
        Position("SG", "Shooting guard", "GUARD", (0.36, 0.15, 0.05, 0.14, 0.16, 0.14)),
        Position("SF", "Small forward", "WING", (0.28, 0.12, 0.14, 0.18, 0.18, 0.10)),
        Position("PF", "Power forward", "BIG", (0.22, 0.06, 0.28, 0.22, 0.14, 0.08)),
        Position("C", "Center", "BIG", (0.18, 0.04, 0.34, 0.28, 0.10, 0.06)),
    ),
    stats=(
        Stat("points", "Points", headline=True),
        Stat("assists", "Assists", headline=True),
        Stat("rebounds", "Rebounds", headline=True),
        Stat("steals", "Steals"),
        Stat("blocks", "Blocks"),
        Stat("field_goals", "Field goals made"),
        Stat("three_pointers", "Three-pointers made"),
        Stat("fg_pct", "Field goal", "%", agg="avg", headline=True),
        Stat("turnovers", "Turnovers"),
        Stat("distance_km", "Distance", "km"),
        Stat("top_speed_kmh", "Top speed", "km/h", agg="max", headline=True),
    ),
    events=(
        Event("three_pointer", "Three-pointer", "three_pointers", "attack", highlight=True),
        Event("basket", "Basket", "field_goals", "attack", cap=4),
        Event("assist", "Assist", "assists", "attack", cap=4),
        Event("rebound", "Rebound", "rebounds", "defence", cap=4),
        Event("steal", "Steal", "steals", "midfield", highlight=True),
        Event("block", "Block", "blocks", "defence", highlight=True),
    ),
    lineup=("SG", "PG", "SF", "PF", "C", "PG", "SG", "SF", "PF", "C"),
)

HANDBALL = Sport(
    key="handball",
    name="Handball",
    minutes=60,
    starters=7,
    bench=5,
    attributes=(
        Attribute("shooting", "Shooting", "SHO"),
        Attribute("playmaking", "Playmaking", "PLY"),
        Attribute("speed", "Speed", "SPD"),
        Attribute("defense", "Defense", "DEF"),
        Attribute("power", "Power", "POW"),
        Attribute("stamina", "Stamina", "STA"),
    ),
    positions=(
        Position("GK", "Goalkeeper", "GK", (0.00, 0.10, 0.15, 0.55, 0.10, 0.10)),
        Position("W", "Wing", "ATT", (0.30, 0.08, 0.32, 0.10, 0.05, 0.15)),
        Position("B", "Back", "ATT", (0.32, 0.15, 0.10, 0.15, 0.20, 0.08)),
        Position("CB", "Centre back", "MID", (0.22, 0.36, 0.12, 0.10, 0.08, 0.12)),
        Position("P", "Pivot", "DEF", (0.25, 0.08, 0.05, 0.27, 0.28, 0.07)),
    ),
    stats=(
        Stat("goals", "Goals", headline=True),
        Stat("assists", "Assists", headline=True),
        Stat("shots", "Shots"),
        Stat("shot_pct", "Shot accuracy", "%", agg="avg", headline=True),
        Stat("steals", "Steals"),
        Stat("blocks", "Blocks"),
        Stat("saves", "Saves"),
        Stat("turnovers", "Turnovers"),
        Stat("distance_km", "Distance", "km", headline=True),
        Stat("top_speed_kmh", "Top speed", "km/h", agg="max", headline=True),
    ),
    events=(
        Event("goal", "Goal", "goals", "attack", highlight=True, cap=5),
        Event("assist", "Assist", "assists", "attack", cap=4),
        Event("steal", "Steal", "steals", "midfield", highlight=True),
        Event("block", "Block", "blocks", "defence", cap=4),
        Event("save", "Save", "saves", "defence", highlight=True, cap=5),
    ),
    lineup=("B", "CB", "W", "B", "W", "P", "GK", "B", "W", "P", "GK", "CB"),
)

RUGBY = Sport(
    key="rugby",
    name="Rugby",
    minutes=80,
    starters=15,
    bench=5,
    attributes=(
        Attribute("carrying", "Carrying", "CAR"),
        Attribute("tackling", "Tackling", "TKL"),
        Attribute("kicking", "Kicking", "KIC"),
        Attribute("speed", "Speed", "SPD"),
        Attribute("power", "Power", "POW"),
        Attribute("work_rate", "Work rate", "WRK"),
    ),
    positions=(
        Position("PR", "Prop", "FWD", (0.15, 0.25, 0.00, 0.03, 0.42, 0.15)),
        Position("HK", "Hooker", "FWD", (0.15, 0.27, 0.03, 0.05, 0.32, 0.18)),
        Position("LK", "Lock", "FWD", (0.17, 0.27, 0.00, 0.05, 0.33, 0.18)),
        Position("FL", "Flanker", "FWD", (0.18, 0.32, 0.00, 0.12, 0.16, 0.22)),
        Position("N8", "Number eight", "FWD", (0.28, 0.25, 0.02, 0.10, 0.20, 0.15)),
        Position("SH", "Scrum-half", "BACK", (0.12, 0.13, 0.25, 0.20, 0.03, 0.27)),
        Position("FH", "Fly-half", "BACK", (0.15, 0.10, 0.40, 0.15, 0.03, 0.17)),
        Position("CE", "Centre", "BACK", (0.30, 0.22, 0.08, 0.20, 0.10, 0.10)),
        Position("WG", "Wing", "BACK", (0.30, 0.10, 0.05, 0.42, 0.05, 0.08)),
        Position("FB", "Fullback", "BACK", (0.22, 0.12, 0.26, 0.25, 0.05, 0.10)),
    ),
    stats=(
        Stat("tries", "Tries", headline=True),
        Stat("points", "Points", headline=True),
        Stat("carries", "Carries"),
        Stat("metres_gained", "Metres gained", "m", headline=True),
        Stat("line_breaks", "Line breaks"),
        Stat("tackles", "Tackles"),
        Stat("tackle_pct", "Tackle success", "%", agg="avg"),
        Stat("offloads", "Offloads"),
        Stat("turnovers_won", "Turnovers won"),
        Stat("distance_km", "Distance", "km"),
        Stat("top_speed_kmh", "Top speed", "km/h", agg="max", headline=True),
    ),
    events=(
        Event("try", "Try", "tries", "attack", highlight=True),
        Event("line_break", "Line break", "line_breaks", "midfield", highlight=True, cap=3),
        Event("offload", "Offload", "offloads", "midfield", cap=3),
        Event("tackle", "Tackle", "tackles", "defence", cap=4),
        Event("turnover", "Turnover won", "turnovers_won", "defence", highlight=True),
    ),
    lineup=(
        "FH", "WG", "CE", "N8", "SH", "FL", "FL", "LK", "LK", "PR", "PR", "HK", "CE", "WG", "FB",
        "PR", "HK", "LK", "SH", "CE",
    ),
)  # fmt: skip

SPORTS: dict[str, Sport] = {s.key: s for s in (FOOTBALL, BASKETBALL, HANDBALL, RUGBY)}


@dataclass(frozen=True)
class Variant:
    """Where exactly a player plays within a position: its side (left-back,
    right-back) or its speciality (loosehead or tighthead prop)."""

    key: str
    label: str
    abbr: str


# Positions that are played on a side or as a speciality. A position not
# listed is played one way only (a goalkeeper, a point guard).
VARIANTS: dict[str, dict[str, tuple[Variant, ...]]] = {
    "football": {
        "CB": (
            Variant("left", "Left centre-back", "LCB"),
            Variant("right", "Right centre-back", "RCB"),
        ),
        "FB": (Variant("left", "Left-back", "LB"), Variant("right", "Right-back", "RB")),
        "W": (Variant("left", "Left winger", "LW"), Variant("right", "Right winger", "RW")),
    },
    "handball": {
        "W": (Variant("left", "Left wing", "LW"), Variant("right", "Right wing", "RW")),
        "B": (Variant("left", "Left back", "LB"), Variant("right", "Right back", "RB")),
    },
    "rugby": {
        "PR": (
            Variant("loosehead", "Loosehead prop", "LHP"),
            Variant("tighthead", "Tighthead prop", "THP"),
        ),
        "FL": (
            Variant("blindside", "Blindside flanker", "BSF"),
            Variant("openside", "Openside flanker", "OSF"),
        ),
        "CE": (
            Variant("inside", "Inside centre", "IC"),
            Variant("outside", "Outside centre", "OC"),
        ),
        "WG": (Variant("left", "Left wing", "LW"), Variant("right", "Right wing", "RW")),
    },
}


def variants_of(sport_key: str, position_key: str) -> tuple[Variant, ...]:
    return VARIANTS.get(sport_key, {}).get(position_key, ())


def variant_of(sport_key: str, position_key: str, variant_key: str | None) -> Variant | None:
    return next((v for v in variants_of(sport_key, position_key) if v.key == variant_key), None)


# Player profiles: what kind of player a card shows, the same five words in
# every sport, each read from the attributes that make it in that sport.
PROFILES: tuple[tuple[str, str, str], ...] = (
    ("defensive", "Defensive", "Wins the ball back and protects the goal"),
    ("attacking", "Attacking", "Scores and makes the difference up front"),
    ("playmaker", "Playmaker", "Runs the game and creates for others"),
    ("athlete", "Athlete", "Pace, power and an engine that never stops"),
    ("all_rounder", "All-rounder", "No weak spot: solid everywhere"),
)

PROFILE_ATTRIBUTES: dict[str, dict[str, tuple[str, ...]]] = {
    "football": {
        "defensive": ("defending",),
        "attacking": ("finishing", "technique"),
        "playmaker": ("vision", "technique"),
        "athlete": ("speed", "stamina"),
    },
    "basketball": {
        "defensive": ("defense", "rebounding"),
        "attacking": ("scoring",),
        "playmaker": ("playmaking", "decision"),
        "athlete": ("athleticism",),
    },
    "handball": {
        "defensive": ("defense",),
        "attacking": ("shooting", "power"),
        "playmaker": ("playmaking",),
        "athlete": ("speed", "stamina"),
    },
    "rugby": {
        "defensive": ("tackling", "work_rate"),
        "attacking": ("carrying", "speed"),
        "playmaker": ("kicking",),
        "athlete": ("speed", "power"),
    },
}

# How far the attributes of a profile must stand above the player's own
# average for the card to take that profile; below it, the player is an
# all-rounder.
PROFILE_MARGIN = 3.0


def profile_scores(sport_key: str, attributes: dict[str, float]) -> dict[str, float]:
    """Per profile, how far its attributes stand above the player's average."""
    if not attributes:
        return {}
    average = sum(attributes.values()) / len(attributes)
    scores: dict[str, float] = {}
    for key, keys in PROFILE_ATTRIBUTES.get(sport_key, {}).items():
        values = [attributes[k] for k in keys if k in attributes]
        if values:
            scores[key] = sum(values) / len(values) - average
    return scores


def profile_of(sport_key: str, attributes: dict[str, float]) -> dict[str, str] | None:
    """The profile of a card: the one that stands out most, or all-rounder."""
    scores = profile_scores(sport_key, attributes)
    if not scores:
        return None
    best = max(scores, key=lambda key: scores[key])
    key = best if scores[best] >= PROFILE_MARGIN else "all_rounder"
    label = next(label for k, label, _ in PROFILES if k == key)
    return {"key": key, "label": label}


def describe(sport: Sport) -> dict:
    """A sport as the interface reads it."""
    return {
        "key": sport.key,
        "name": sport.name,
        "minutes": sport.minutes,
        "attributes": [{"key": a.key, "label": a.label, "abbr": a.abbr} for a in sport.attributes],
        "positions": [
            {
                "key": p.key,
                "label": p.label,
                "line": p.line,
                "variants": [
                    {"key": v.key, "label": v.label, "abbr": v.abbr}
                    for v in variants_of(sport.key, p.key)
                ],
            }
            for p in sport.positions
        ],
        "stats": [
            {"key": s.key, "label": s.label, "unit": s.unit, "agg": s.agg, "headline": s.headline}
            for s in sport.stats
        ],
        "events": [
            {"key": e.key, "label": e.label, "highlight": e.highlight} for e in sport.events
        ],
        "profiles": [
            {
                "key": key,
                "label": label,
                "hint": hint,
                "attributes": list(PROFILE_ATTRIBUTES.get(sport.key, {}).get(key, ())),
            }
            for key, label, hint in PROFILES
        ],
    }
