"""The simulated engine: it draws a match instead of reading the footage.

Each player has a level per attribute and a growth (models/simulation.py). A
match is that level, the form of the day, and the statistics that follow from
it. The same match always gives the same output (the draw is seeded by the
match), and nothing in it comes from the video file.

It stands in for the models that will read the footage: same interface
(engine/base.py), same output.
"""

import math
import random
from collections.abc import Callable
from datetime import date

from sqlalchemy.orm import Session
from sqlmodel import select

from app.core.sports import SPORTS, Position, Sport
from app.engine import heatmaps
from app.engine.base import AnalysisOutput, EventOut, PlayerOut
from app.models import Club, Match, Player, PlayerMatchStats, SimulatedTalent

FPS = 25
# One frame in five is looked at.
SAMPLING = 5

Perf = dict[str, float]
Stats = dict[str, float]


def _poisson(rng: random.Random, lam: float) -> int:
    if lam <= 0:
        return 0
    threshold, k, p = math.exp(-lam), 0, 1.0
    while True:
        p *= rng.random()
        if p <= threshold:
            return k
        k += 1


def _binomial(rng: random.Random, n: int, p: float) -> int:
    p = max(0.0, min(1.0, p))
    return sum(1 for _ in range(n) if rng.random() < p)


def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def _football(rng: random.Random, p: Perf, position: Position, share: float) -> Stats:
    line = position.line
    attack = {"GK": 0.0, "DEF": 0.2, "MID": 0.55, "ATT": 1.1}[line]
    attack = {"AM": 0.9, "ST": 1.6}.get(position.key, attack)
    defence = {"GK": 0.3, "DEF": 1.3, "MID": 0.8, "ATT": 0.3}[line]
    shots = _poisson(rng, share * attack * (0.5 + p["finishing"] / 30))
    on_target = _binomial(rng, shots, 0.25 + p["finishing"] / 220)
    goals = _binomial(rng, on_target, 0.15 + p["finishing"] / 400)
    key_passes = _poisson(rng, share * (0.3 + attack * 0.5) * p["vision"] / 38)
    keeper = line == "GK"
    return {
        "goals": goals,
        "assists": _binomial(rng, key_passes, 0.16),
        "shots": shots,
        "shots_on_target": on_target,
        "key_passes": key_passes,
        "pass_accuracy": round(_clamp(55 + p["vision"] * 0.35 + rng.gauss(0, 3), 50, 96), 1),
        "dribbles": _poisson(rng, share * attack * p["technique"] / 30),
        "tackles": _poisson(rng, share * defence * p["defending"] / 28),
        "interceptions": _poisson(rng, share * defence * p["defending"] / 40),
        "saves": _poisson(rng, share * 3.2 * p["defending"] / 70) if keeper else 0,
        "sprints": 0 if keeper else int(share * (6 + p["speed"] / 4.5)),
        "distance_km": round(
            share * (4.6 if keeper else 7.2 + p["stamina"] / 22 + rng.gauss(0, 0.3)), 1
        ),
        "top_speed_kmh": round(24 + p["speed"] / 8.5 + rng.gauss(0, 0.5), 1),
    }


def _basketball(rng: random.Random, p: Perf, position: Position, share: float) -> Stats:
    big = position.line == "BIG"
    guard = position.line == "GUARD"
    attempts = _poisson(rng, share * (6 + p["scoring"] / 20))
    three_attempts = _binomial(rng, attempts, 0.18 if big else 0.36)
    threes = _binomial(rng, three_attempts, 0.2 + p["scoring"] / 420)
    twos = _binomial(rng, attempts - three_attempts, 0.34 + p["scoring"] / 360)
    free_throws = _poisson(rng, share * (0.8 + p["scoring"] / 45))
    made = twos + threes
    return {
        "points": 2 * twos + 3 * threes + free_throws,
        "assists": _poisson(rng, share * p["playmaking"] / (11 if guard else 22)),
        "rebounds": _poisson(rng, share * p["rebounding"] / (7 if big else 14)),
        "steals": _poisson(rng, share * p["defense"] / 50),
        "blocks": _poisson(rng, share * p["defense"] / (60 if big else 160)),
        "field_goals": made,
        "three_pointers": threes,
        "fg_pct": round(100 * made / attempts, 1) if attempts else 0.0,
        "turnovers": _poisson(rng, share * max(0.4, 3.0 - p["decision"] / 40)),
        "distance_km": round(share * (3.6 + p["athleticism"] / 60 + rng.gauss(0, 0.15)), 1),
        "top_speed_kmh": round(21.5 + p["athleticism"] / 9 + rng.gauss(0, 0.5), 1),
    }


def _handball(rng: random.Random, p: Perf, position: Position, share: float) -> Stats:
    keeper = position.line == "GK"
    attack = {"GK": 0.0, "ATT": 1.2, "MID": 1.0, "DEF": 0.8}[position.line]
    shots = _poisson(rng, share * attack * (2.5 + p["shooting"] / 13))
    goals = _binomial(rng, shots, 0.38 + p["shooting"] / 320)
    return {
        "goals": goals,
        "assists": _poisson(rng, share * attack * p["playmaking"] / 26),
        "shots": shots,
        "shot_pct": round(100 * goals / shots, 1) if shots else 0.0,
        "steals": 0 if keeper else _poisson(rng, share * p["defense"] / 60),
        "blocks": 0 if keeper else _poisson(rng, share * p["defense"] / 70),
        "saves": _poisson(rng, share * (5 + p["defense"] / 8)) if keeper else 0,
        "turnovers": 0 if keeper else _poisson(rng, share * max(0.3, 2.4 - p["playmaking"] / 45)),
        "distance_km": round(
            share * (1.8 if keeper else 3.8 + p["stamina"] / 50 + rng.gauss(0, 0.15)), 1
        ),
        "top_speed_kmh": round(22.5 + p["speed"] / 9 + rng.gauss(0, 0.5), 1),
    }


def _rugby(rng: random.Random, p: Perf, position: Position, share: float) -> Stats:
    back = position.line == "BACK"
    carries = _poisson(rng, share * (4 + p["carrying"] / 9))
    metres = round(carries * max(1.0, 2.5 + p["carrying"] / 22 + rng.gauss(0, 0.8)))
    tries = _binomial(rng, carries, (0.02 if back else 0.008) + p["carrying"] / 4000)
    tackles = _poisson(rng, share * (5 + p["tackling"] / 8) * (0.7 if back else 1.15))
    kicker = position.key in ("FH", "FB")
    kick_points = _poisson(rng, share * p["kicking"] / 16) if kicker else 0
    return {
        "tries": tries,
        "points": 5 * tries + kick_points,
        "carries": carries,
        "metres_gained": metres,
        "line_breaks": _binomial(rng, carries, 0.04 + p["speed"] / 900),
        "tackles": tackles,
        "tackle_pct": round(_clamp(60 + p["tackling"] * 0.35 + rng.gauss(0, 3), 50, 98), 1),
        "offloads": _poisson(rng, share * p["carrying"] / 60),
        "turnovers_won": _poisson(rng, share * p["work_rate"] / 75),
        "distance_km": round(share * (5.5 + p["work_rate"] / 30 + rng.gauss(0, 0.25)), 1),
        "top_speed_kmh": round(23 + p["speed"] / 8.5 + rng.gauss(0, 0.5), 1),
    }


_GENERATORS: dict[str, Callable[[random.Random, Perf, Position, float], Stats]] = {
    "football": _football,
    "basketball": _basketball,
    "handball": _handball,
    "rugby": _rugby,
}

# What the team scores, from the statistics of its players.
_TEAM_SCORE: dict[str, Callable[[list[Stats]], int]] = {
    "football": lambda rows: int(sum(r["goals"] for r in rows)),
    "basketball": lambda rows: int(sum(r["points"] for r in rows)),
    "handball": lambda rows: int(sum(r["goals"] for r in rows)),
    "rugby": lambda rows: int(sum(r["points"] for r in rows)),
}

_ZONES = {"attack": (68, 97), "midfield": (35, 68), "defence": (4, 35)}


def new_talent(
    rng: random.Random, sport: Sport, position_key: str, level: float, age: int
) -> SimulatedTalent:
    """A talent around `level`, shaped by the position: a striker finishes
    better than he defends."""
    weights = sport.weights(position_key)
    mean_weight = 1 / len(weights)
    shaped = {key: level + (w - mean_weight) * 55 + rng.gauss(0, 5) for key, w in weights.items()}
    # The shape of a position does not change the level: weighed for the
    # position, the talent is worth `level`, for a keeper as for a striker.
    shift = level - sum(shaped[key] * w for key, w in weights.items())
    base = {key: round(_clamp(value + shift, 30, 95), 1) for key, value in shaped.items()}
    growth = _clamp(rng.gauss(0.35, 0.45) + max(0, 20 - age) * 0.08, -0.3, 1.4)
    return SimulatedTalent(player_id=0, base=base, growth=round(growth, 2))


def _age(player: Player, on: date) -> int:
    born = player.birth_date
    return on.year - born.year - ((on.month, on.day) < (born.month, born.day))


class SimulatedEngine:
    name = "simulated-v0"
    simulated = True
    # Mixed into the seed of each match: another value, another season.
    salt = 6

    def analyse(self, db: Session, match: Match, club: Club, squad: list[Player]) -> AnalysisOutput:
        sport = SPORTS[match.sport]
        rng = random.Random((match.id or 0) * 7919 + self.salt)
        generate = _GENERATORS[sport.key]

        played = self._minutes(rng, sport, squad)
        team_form = rng.gauss(0, 2)
        players: list[PlayerOut] = []
        events: list[EventOut] = []
        for player, minutes in played:
            talent = self._talent(db, rng, sport, player, match.match_date)
            earlier = self._matches_before(db, player)
            position = sport.position(player.position)
            # Against the opposition of its league a player looks better than
            # on an absolute scale: the pipeline brings the rating back.
            performance = {
                key: _clamp(
                    talent.base.get(key, 55)
                    + talent.growth * earlier
                    + team_form
                    + rng.gauss(0, 4),
                    25,
                    97,
                )
                for key in sport.attribute_keys
            }
            share = minutes / sport.minutes
            stats = generate(rng, performance, position, share)
            scores = {
                key: round(_clamp(value / club.level_coef, 20, 99), 1)
                for key, value in performance.items()
            }
            players.append(PlayerOut(player.id or 0, minutes, stats, scores))
            events.extend(self._events(rng, sport, player.id or 0, minutes, stats))

        # Where each one played: a draw of its own (engine/heatmaps.py), which
        # leaves the draw of the match above untouched.
        squad_by_id = {player.id: player for player, _ in played}
        for measured in players:
            player = squad_by_id[measured.player_id]
            measured.heatmap = heatmaps.draw(
                sport,
                player.position,
                player.position_variant,
                match.id or 0,
                measured.player_id,
                measured.minutes,
                [(e.x, e.y) for e in events if e.player_id == measured.player_id],
            )

        score_for = _TEAM_SCORE[sport.key]([p.stats for p in players])
        events.sort(key=lambda e: e.minute)
        frames = sport.minutes * 60 * FPS
        return AnalysisOutput(
            score_for=score_for,
            score_against=self._opponent_score(rng, sport, score_for),
            players=players,
            events=events,
            frames=frames,
            frames_sampled=frames // SAMPLING,
            # A position for each player in each sampled frame.
            data_points=(frames // SAMPLING) * len(players),
        )

    def _minutes(
        self, rng: random.Random, sport: Sport, squad: list[Player]
    ) -> list[tuple[Player, int]]:
        """Who plays, and for how long: the first of the squad start, the last
        starters are sometimes rested for a player of the bench."""
        starters = list(squad[: sport.starters])
        # The bench of the day: drawn among the players who do not start.
        reserves = list(squad[sport.starters :])
        rng.shuffle(reserves)
        bench = reserves[: sport.bench]
        for _ in range(rng.randint(0, 2)):
            if bench and len(starters) > 4:
                out = rng.randrange(4, len(starters))
                starters[out], bench[0] = bench[0], starters[out]
                bench = bench[1:] + bench[:1]
        played: list[tuple[Player, int]] = []
        rotating = sport.key in ("basketball", "handball")
        for player in starters:
            share = rng.uniform(0.6, 0.85) if rotating else rng.choice((1, 1, 1, 0.85, 0.75))
            played.append((player, max(1, round(sport.minutes * share))))
        for player in bench:
            if rotating or rng.random() < 0.85:
                share = rng.uniform(0.2, 0.5) if rotating else rng.uniform(0.12, 0.35)
                played.append((player, max(1, round(sport.minutes * share))))
        return played

    def _talent(
        self, db: Session, rng: random.Random, sport: Sport, player: Player, on: date
    ) -> SimulatedTalent:
        talent = db.get(SimulatedTalent, player.id)
        if talent is None:
            # A player added after the demo data: a talent of his own.
            own = random.Random((player.id or 0) * 104729)
            talent = new_talent(own, sport, player.position, own.gauss(62, 6), _age(player, on))
            talent.player_id = player.id or 0
            db.add(talent)
            db.flush()
        return talent

    def _matches_before(self, db: Session, player: Player) -> int:
        rows = db.scalars(
            select(PlayerMatchStats.id).where(PlayerMatchStats.player_id == player.id)
        ).all()
        return len(rows)

    def _events(
        self, rng: random.Random, sport: Sport, player_id: int, minutes: int, stats: Stats
    ) -> list[EventOut]:
        events: list[EventOut] = []
        for definition in sport.events:
            count = min(int(stats.get(definition.stat, 0)), definition.cap)
            low, high = _ZONES[definition.zone]
            for _ in range(count):
                events.append(
                    EventOut(
                        player_id=player_id,
                        minute=rng.randint(1, max(1, minutes)),
                        type=definition.key,
                        x=round(rng.uniform(low, high), 1),
                        y=round(_clamp(rng.gauss(50, 22), 4, 96), 1),
                        highlight=definition.highlight,
                    )
                )
        return events

    def _opponent_score(self, rng: random.Random, sport: Sport, score_for: int) -> int:
        if sport.key == "football":
            return _poisson(rng, 1.3)
        if sport.key == "rugby":
            return max(0, round(score_for + rng.gauss(-2, 9)))
        return max(0, round(score_for + rng.gauss(-1, 7)))
