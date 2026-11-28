"""The demo data: eight invented clubs in four sports, their squads, and five
analysed matches each.

Everything is drawn from one seeded generator: the same data every time. The
matches go through the real pipeline (engine/pipeline.py), without its pauses,
so the cards and their history are what the application itself computes.

A few players have a story written by hand (`STORIES`): the striker whose card
climbs match after match, the winger of a weak league that the level
adjustment keeps honest, a stand-out in each other sport.
"""

import logging
import random
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any

from sqlalchemy import func
from sqlalchemy.orm import Session
from sqlmodel import col, select

from app.core.database import SessionLocal, drop_db, init_db
from app.core.sports import SPORTS, variants_of
from app.engine import pipeline
from app.engine.simulated import new_talent
from app.models import (
    Club,
    Match,
    MatchEvent,
    Player,
    PlayerCard,
    ShortlistItem,
    SimulatedTalent,
)
from app.services import recruiter
from app.services.matches import clear_uploads

logger = logging.getLogger(__name__)

SEED = 2026
MATCHES_PER_CLUB = 5


@dataclass(frozen=True)
class ClubSeed:
    name: str
    short_name: str
    city: str
    region: str
    sport: str
    category: str
    level: str
    level_coef: float
    color: str
    # The talent its players are drawn around, on the scale of the cards.
    mean: float
    gender: str
    ages: tuple[int, int]


@dataclass(frozen=True)
class Story:
    """A player written by hand: where in which squad, who, and the talent."""

    club: int
    slot: int
    first_name: str
    last_name: str
    age: int
    base: dict[str, float]
    growth: float


CLUBS = (
    ClubSeed("FC Rive Dorée", "FRD", "Lyon", "Auvergne-Rhône-Alpes", "football",
             "U19 Men", "Regional 1 U19", 0.88, "#F2994A", 67, "m", (16, 18)),
    ClubSeed("AS Port-Clair", "ASP", "Nantes", "Pays de la Loire", "football",
             "Senior Men", "Departmental 1", 0.78, "#2D9CDB", 58, "m", (18, 27)),
    ClubSeed("Étoile Valmont", "EVA", "Lille", "Hauts-de-France", "football",
             "U17 Women", "Regional 1 U17", 0.84, "#BB6BD9", 62, "f", (15, 17)),
    ClubSeed("Les Docks Basket", "LDB", "Marseille", "Provence-Alpes-Côte d'Azur", "basketball",
             "U18 Men", "Regional U18", 0.86, "#EB5757", 66, "m", (16, 18)),
    ClubSeed("BC Hautes-Rives", "BHR", "Strasbourg", "Grand Est", "basketball",
             "Senior Women", "Pre-National", 0.92, "#27AE60", 71, "f", (18, 26)),
    ClubSeed("HBC Montbrisé", "HBM", "Toulouse", "Occitanie", "handball",
             "U18 Women", "Regional U18", 0.85, "#F2C94C", 65, "f", (16, 18)),
    ClubSeed("Entente Val-Marine", "EVM", "Rennes", "Bretagne", "handball",
             "Senior Men", "National 3", 0.94, "#56CCF2", 73, "m", (18, 28)),
    ClubSeed("RC Combe-Noire", "RCN", "Bordeaux", "Nouvelle-Aquitaine", "rugby",
             "U19 Men", "Regional 1 U19", 0.87, "#6FCF97", 66, "m", (17, 19)),
)  # fmt: skip

STORIES = (
    # The striker of the demo: a card that climbs with every match.
    Story(0, 0, "Rayan", "Morel", 17,
          {"speed": 79, "finishing": 77, "vision": 63, "technique": 73, "defending": 38, "stamina": 70},
          2.0),
    # The hidden gem of a weak league: what he shows there is worth less.
    Story(1, 1, "Naël", "Bouvier", 19,
          {"speed": 86, "finishing": 78, "vision": 72, "technique": 83, "defending": 40, "stamina": 74},
          1.0),
    Story(3, 0, "Timéo", "Vasseur", 17,
          {"scoring": 82, "playmaking": 70, "rebounding": 52, "defense": 66, "athleticism": 80, "decision": 72},
          1.2),
    Story(5, 0, "Inès", "Belkacem", 17,
          {"shooting": 84, "playmaking": 72, "speed": 70, "defense": 68, "power": 78, "stamina": 70},
          1.1),
    # The best card of the demo: a senior of the strongest league.
    Story(6, 0, "Aurélien", "Tessier", 21,
          {"shooting": 92, "playmaking": 84, "speed": 80, "defense": 82, "power": 90, "stamina": 82},
          1.0),
    Story(7, 0, "Baptiste", "Lagarde", 18,
          {"carrying": 70, "tackling": 62, "kicking": 86, "speed": 74, "power": 55, "work_rate": 78},
          1.0),
)  # fmt: skip

# (club, slot) of the players who do not show their profile to recruiters.
HIDDEN = {(1, 12), (4, 7), (6, 9)}
# The recruiter of the demo already follows two football attackers, so the
# first comparison of the shortlist compares like with like: the striker of
# the demo, and the best striker or winger of another club (`_shortlist`).
SHORTLIST_STAR = (0, 0)
SHORTLIST_POSITIONS = ("ST", "W")

FIRST_NAMES = {
    "m": (
        "Lucas", "Enzo", "Noah", "Mathis", "Yanis", "Théo", "Hugo", "Ilyes", "Malo", "Sacha",
        "Nolan", "Adama", "Tiago", "Léo", "Jules", "Gabin", "Amine", "Samuel", "Ethan", "Maël",
        "Bilal", "Esteban", "Oscar", "Milan", "Côme", "Souleymane", "Mehdi", "Antoine", "Victor",
        "Kenzo", "Ismaël", "Axel", "Robin", "Valentin", "Diego", "Loris", "Eliott", "Sofiane",
        "Marius", "Aurélien", "Yoann", "Quentin",
    ),
    "f": (
        "Emma", "Jade", "Louise", "Lina", "Chloé", "Léa", "Manon", "Camille", "Sarah", "Zoé",
        "Anna", "Juliette", "Nour", "Aya", "Clara", "Margaux", "Romane", "Lou", "Maëlys",
        "Yasmine", "Fatou", "Aminata", "Elsa", "Océane", "Salomé", "Capucine", "Mila", "Noémie",
        "Assia", "Lison", "Mathilde", "Awa", "Thaïs", "Agathe", "Solène", "Clémence",
    ),
}  # fmt: skip

LAST_NAMES = (
    "Martin", "Bernard", "Dubois", "Moreau", "Laurent", "Girard", "Lefèvre", "Roux", "Mercier",
    "Diallo", "Benali", "Haddad", "Nguyen", "Da Silva", "Ferreira", "Koné", "Camara", "Marchand",
    "Perrin", "Renard", "Colin", "Vidal", "Brunet", "Schmitt", "Rey", "Leroy", "Garnier", "Faure",
    "Carpentier", "Meunier", "Lemoine", "Barbier", "Gauthier", "Chevalier", "Masson", "Royer",
    "Picard", "Hamon", "Le Gall", "Guillou", "Besson", "Aubert", "Jacquet", "Sow", "Bah",
    "Ndiaye", "Bouaziz", "Mansouri", "Pereira", "Lopez", "Rossi", "Costa", "Morin", "Lambert",
    "Dupuis", "Hubert", "Blanchard", "Rolland", "Charpentier", "Poulain", "Tessier", "Klein",
    "Weber", "Jourdan", "Maillard", "Delmas", "Baron", "Langlois", "Pruvost", "Coulibaly",
    "Keita", "Fofana", "Amrani", "Khelifi", "Tran", "Pham",
)  # fmt: skip

OPPONENTS = {
    "football": (
        "FC Mont-Verdun", "AS Val-Garance", "US Pont-des-Aulnes", "ES Bois-Jorand",
        "CS La Garenne-Vieille", "Olympique Haut-Plateau",
    ),
    "basketball": (
        "BC Trois-Fontaines", "Étoile Port-Vieux", "ASB Les Capucines", "Cercle Belle-Rive",
        "BC La Tour-Blanche", "Union Pont-Royal",
    ),
    "handball": (
        "HBC Val-de-Brume", "Entente Les Sablons", "US Haute-Combe", "HB Pont-Vieux",
        "Cercle des Remparts", "HBC Roche-Claire",
    ),
    "rugby": (
        "RC Haut-Pays", "US Deux-Rivières", "Stade Pierre-Levée", "RC La Bastide-Vieille",
        "Ovalie Val-d'Or", "RC Font-Romaine",
    ),
}  # fmt: skip

# Shirt numbers, in the order of the sport's lineup.
JERSEYS = {
    "football": (9, 7, 10, 8, 6, 2, 4, 5, 3, 11, 1, 19, 14, 15, 17, 16, 12, 18),
    "basketball": (7, 4, 11, 14, 15, 5, 8, 10, 12, 13),
    "handball": (9, 10, 7, 5, 11, 13, 1, 19, 21, 22, 16, 8),
    "rugby": (10, 11, 12, 8, 9, 6, 7, 4, 5, 1, 3, 2, 13, 14, 15, 17, 16, 18, 20, 22),
}

# Average height in centimetres, and what a position adds to it.
_HEIGHTS = {
    ("football", "m"): 178, ("football", "f"): 166,
    ("basketball", "m"): 190, ("basketball", "f"): 176,
    ("handball", "m"): 187, ("handball", "f"): 172,
    ("rugby", "m"): 183, ("rugby", "f"): 170,
}  # fmt: skip
_POSITION_HEIGHTS = {
    "football": {"GK": 8, "CB": 6, "ST": 2, "W": -3, "FB": -2},
    "basketball": {"PG": -8, "SG": -3, "SF": 2, "PF": 7, "C": 11},
    "handball": {"GK": 4, "W": -6, "B": 5, "P": 4},
    "rugby": {"HK": -3, "LK": 13, "FL": 5, "N8": 7, "SH": -9, "FH": -3, "WG": -1},
}


def is_empty(db: Session) -> bool:
    return not db.scalar(select(func.count()).select_from(Club))


def _name(rng: random.Random, gender: str, used: set[tuple[str, str]]) -> tuple[str, str]:
    while True:
        name = (rng.choice(FIRST_NAMES[gender]), rng.choice(LAST_NAMES))
        if name not in used:
            used.add(name)
            return name


def _birth_date(rng: random.Random, today: date, age: int) -> date:
    """A birthday within the last year: the player is `age` today."""
    try:
        birthday = today.replace(year=today.year - age)
    except ValueError:  # 29 February
        birthday = today.replace(year=today.year - age, day=28)
    return birthday - timedelta(days=rng.randint(1, 360))


def _height(rng: random.Random, sport: str, gender: str, position: str, age: int) -> int:
    height = _HEIGHTS[(sport, gender)] + _POSITION_HEIGHTS[sport].get(position, 0)
    return round(height + rng.gauss(0, 4) - (2 if age <= 16 else 0))


def _side(rng: random.Random) -> str:
    draw = rng.random()
    return "Right" if draw < 0.78 else "Left" if draw < 0.96 else "Both"


def _squads(db: Session, rng: random.Random, today: date) -> tuple[list[Club], dict[Any, Player]]:
    """The clubs and their players, one per position of the sport's lineup.
    Returns the clubs, and the players by (club, slot)."""
    stories = {(story.club, story.slot): story for story in STORIES}
    used = {(story.first_name, story.last_name) for story in STORIES}
    clubs: list[Club] = []
    players: dict[Any, Player] = {}
    for club_index, seed_club in enumerate(CLUBS):
        sport = SPORTS[seed_club.sport]
        club = Club(
            name=seed_club.name,
            short_name=seed_club.short_name,
            city=seed_club.city,
            region=seed_club.region,
            sport=sport.key,
            category=seed_club.category,
            level=seed_club.level,
            level_coef=seed_club.level_coef,
            color=seed_club.color,
        )
        db.add(club)
        db.flush()
        clubs.append(club)
        # The n-th player of a position takes its n-th side: the first
        # full-back is the left-back, the second the right-back.
        seen: dict[str, int] = {}
        for slot, position in enumerate(sport.lineup):
            variants = variants_of(sport.key, position)
            variant = variants[seen.get(position, 0) % len(variants)] if variants else None
            seen[position] = seen.get(position, 0) + 1
            story = stories.get((club_index, slot))
            age = story.age if story else rng.randint(*seed_club.ages)
            first_name, last_name = (
                (story.first_name, story.last_name) if story else _name(rng, seed_club.gender, used)
            )
            player = Player(
                club_id=club.id or 0,
                sport=sport.key,
                first_name=first_name,
                last_name=last_name,
                birth_date=_birth_date(rng, today, age),
                position=position,
                jersey_number=JERSEYS[sport.key][slot],
                height_cm=_height(rng, sport.key, seed_club.gender, position, age),
                side=_side(rng),
                position_variant=variant.key if variant else None,
                visible=(club_index, slot) not in HIDDEN,
            )
            # A full-back plays on the side of his strong foot.
            if variant is not None and sport.key == "football" and position == "FB":
                player.side = variant.label.split("-")[0]
            db.add(player)
            db.flush()
            if story:
                talent = SimulatedTalent(player_id=0, base=dict(story.base), growth=story.growth)
            else:
                talent = new_talent(rng, sport, position, rng.gauss(seed_club.mean, 6), age)
            talent.player_id = player.id or 0
            db.add(talent)
            players[(club_index, slot)] = player
    db.commit()
    return clubs, players


def _matches(db: Session, rng: random.Random, clubs: list[Club], today: date) -> list[Match]:
    """One match a week per club, the last one on the most recent Sunday
    before today. In the order of their dates."""
    last_sunday = today - timedelta(days=(today.weekday() + 1) % 7 or 7)
    opponents = {club.id: rng.sample(OPPONENTS[club.sport], MATCHES_PER_CLUB) for club in clubs}
    matches: list[Match] = []
    for day in range(MATCHES_PER_CLUB):
        for club in clubs:
            match = Match(
                club_id=club.id or 0,
                sport=club.sport,
                opponent=opponents[club.id][day],
                match_date=last_sunday - timedelta(weeks=MATCHES_PER_CLUB - 1 - day),
                competition=f"League - Matchday {day + 1}",
                home=(day + (club.id or 0)) % 2 == 0,
            )
            db.add(match)
            matches.append(match)
    db.commit()
    return matches


def _shortlist(db: Session, star: Player) -> list[int]:
    """The shortlist of the demo, picked once the cards are made (no draw of
    the generator): the star, and the best card among the strikers and
    wingers of the same sport in another club who show their profile."""
    rival = db.scalars(
        select(Player)
        .join(PlayerCard, col(PlayerCard.player_id) == col(Player.id))
        .where(
            col(Player.sport) == star.sport,
            col(Player.club_id) != star.club_id,
            col(Player.position).in_(SHORTLIST_POSITIONS),
            col(Player.visible) == True,
            col(PlayerCard.matches) > 0,
        )
        .order_by(col(PlayerCard.overall).desc(), col(Player.id))
        .limit(1)
    ).first()
    return [star.id or 0] + ([rival.id or 0] if rival is not None else [])


def seed(db: Session) -> dict[str, Any]:
    """Load the demo data into an empty database."""
    rng = random.Random(SEED)
    today = date.today()
    clubs, players = _squads(db, rng, today)
    for match in _matches(db, rng, clubs, today):
        pipeline.analyse(db, match)

    recruiter.get_account(db)
    for player_id in _shortlist(db, players[SHORTLIST_STAR]):
        db.add(ShortlistItem(player_id=player_id))
    db.commit()

    overalls = sorted(
        db.scalars(select(col(PlayerCard.overall)).where(col(PlayerCard.matches) > 0)).all()
    )
    summary = {
        "clubs": len(clubs),
        "players": len(players),
        "cards": len(overalls),
        "matches": db.scalar(select(func.count()).select_from(Match)) or 0,
        "events": db.scalar(select(func.count()).select_from(MatchEvent)) or 0,
        "lowest_overall": round(overalls[0]) if overalls else None,
        "highest_overall": round(overalls[-1]) if overalls else None,
    }
    logger.info("Demo data loaded: %s", summary)
    return summary


def reset() -> dict[str, Any]:
    """Drop everything, the footage included, and load the demo data again."""
    drop_db()
    clear_uploads()
    init_db()
    db = SessionLocal()
    try:
        return seed(db)
    finally:
        db.close()
