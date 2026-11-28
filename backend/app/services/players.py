"""Players and their cards, as the interface reads them.

A recruiter without the paid package reads them anonymous: the card and its
figures, never who the player is nor where he plays (`anonymous=True`). A club
or a player reads its own club by name and every other club anonymous: the
routes pass their `Access` (app/api/deps.py), which decides it per club.
"""

from datetime import date
from typing import TYPE_CHECKING, Any

from sqlalchemy import and_, func, or_
from sqlalchemy.orm import Session
from sqlmodel import col, select

from app.core.exceptions import NotFoundError
from app.core.sports import SPORTS, profile_of, variant_of
from app.models import (
    CardSnapshot,
    Club,
    ContactRequest,
    Match,
    MatchEvent,
    Player,
    PlayerCard,
    PlayerMatchStats,
)
from app.services.heatmaps import profile_heatmaps

if TYPE_CHECKING:
    from app.api.deps import Access

SORTS = {
    "overall": (col(PlayerCard.overall).desc(),),
    "potential": (col(PlayerCard.potential).desc(),),
    "rising": (col(PlayerCard.delta).desc(), col(PlayerCard.overall).desc()),
    "youngest": (col(Player.birth_date).desc(),),
}

RECRUITER = "recruiter"

# The prefix of a player's code, per sport.
_SPORT_CODES = {"football": "FB", "basketball": "BK", "handball": "HB", "rugby": "RG"}
ANONYMOUS_CLUB = "Verified club"
ANONYMOUS_COLOR = "#5B6676"
HIDDEN_OPPONENT = "Opponent hidden"
# Why a profile is locked: the plan of a recruiter (Scout Pro unlocks it), or
# another club's player for a club or a player (nothing unlocks it).
LOCK_PLAN = "scout_pro"
LOCK_OTHER_CLUB = "other_club"


def is_anonymous_for(access: "Access | None", anonymous: bool, club_id: int | None) -> bool:
    """Whether a player of this club is shown anonymous: the access decides
    when the route gave one, else the flag (anonymous for everyone or no one)."""
    return access.anonymous_for(club_id) if access is not None else anonymous


def age_on(born: date, on: date | None = None) -> int:
    on = on or date.today()
    return on.year - born.year - ((on.month, on.day) < (born.month, born.day))


def player_code(player: Player) -> str:
    """What an anonymous card is called: stable for a player, and it does not
    give the order the players were added in."""
    prefix = _SPORT_CODES.get(player.sport, player.sport[:2].upper())
    return f"{prefix}-{1000 + ((player.id or 0) * 7919 + 4321) % 9000}"


def club_view(club: Club) -> dict[str, Any]:
    return {
        "id": club.id,
        "name": club.name,
        "short_name": club.short_name,
        "city": club.city,
        "region": club.region,
        "country": club.country,
        "sport": club.sport,
        "category": club.category,
        "level": club.level,
        "level_coef": club.level_coef,
        "color": club.color,
    }


def anonymous_club_view(club: Club) -> dict[str, Any]:
    """The club of an anonymous card: what places the player (region, team,
    league), not what names the club."""
    return {
        **club_view(club),
        "id": None,
        "name": ANONYMOUS_CLUB,
        "short_name": "",
        "city": None,
        "color": ANONYMOUS_COLOR,
    }


def card_view(card: PlayerCard | None) -> dict[str, Any] | None:
    if card is None or card.matches == 0:
        return None
    return {
        "overall": round(card.overall),
        "potential": max(round(card.potential), round(card.overall)),
        "tier": card.tier,
        "attributes": {key: round(value) for key, value in card.attributes.items()},
        "matches": card.matches,
        "delta": card.delta,
        "updated_at": card.updated_at.isoformat(),
    }


def _with_profile(card: dict[str, Any] | None, sport_key: str) -> dict[str, Any] | None:
    """The card, with the kind of player it shows (core/sports.py)."""
    if card is not None:
        card["profile"] = profile_of(sport_key, card["attributes"])
    return card


def parse_attribute_minimums(value: str | None) -> dict[str, int]:
    """`defending:70,speed:65` -> {"defending": 70, "speed": 65}. A part that
    is not `name:number` is left out: a filter typed wrong is no filter."""
    minimums: dict[str, int] = {}
    for part in (value or "").split(","):
        name, _, number = part.partition(":")
        name = name.strip()
        if name and number.strip().isdigit():
            minimums[name] = max(0, min(99, int(number)))
    return minimums


def player_view(
    player: Player, club: Club, card: PlayerCard | None, anonymous: bool = False
) -> dict[str, Any]:
    sport = SPORTS[player.sport]
    variant = variant_of(player.sport, player.position, player.position_variant)
    code = player_code(player)
    return {
        "id": player.id,
        "code": code,
        "anonymous": anonymous,
        "first_name": "" if anonymous else player.first_name,
        "last_name": "" if anonymous else player.last_name,
        "full_name": f"Prospect {code}" if anonymous else f"{player.first_name} {player.last_name}",
        "age": age_on(player.birth_date),
        "birth_year": player.birth_date.year,
        "sport": player.sport,
        "sport_name": sport.name,
        "position": player.position,
        "position_label": variant.label if variant else sport.position(player.position).label,
        "position_variant": player.position_variant,
        "position_abbr": variant.abbr if variant else player.position,
        "jersey_number": None if anonymous else player.jersey_number,
        "height_cm": player.height_cm,
        "side": player.side,
        "nationality": player.nationality,
        "visible": player.visible,
        "club": anonymous_club_view(club) if anonymous else club_view(club),
        "card": _with_profile(card_view(card), player.sport),
    }


def _born_after(max_age: int) -> date:
    """Born after this day: not yet `max_age + 1`."""
    today = date.today()
    try:
        return today.replace(year=today.year - max_age - 1)
    except ValueError:  # 29 February
        return today.replace(year=today.year - max_age - 1, day=28)


def list_players(
    db: Session,
    *,
    sport: str | None = None,
    position: str | None = None,
    club_id: int | None = None,
    region: str | None = None,
    q: str | None = None,
    min_overall: int | None = None,
    max_age: int | None = None,
    sort: str = "overall",
    profile: str | None = None,
    attribute_minimums: dict[str, int] | None = None,
    include_hidden: bool = False,
    anonymous: bool = False,
    access: "Access | None" = None,
    limit: int = 120,
) -> list[dict[str, Any]]:
    """The cards found. With `access`, each player is named or anonymous as
    that viewer may read him; without, `anonymous` holds for all of them."""
    if access is not None:
        anonymous = access.anonymous
    # The club whose players are named in an otherwise anonymous list.
    named_club = access.own_club_id if access is not None and anonymous else None
    query = (
        select(Player, Club, PlayerCard)
        .join(Club, col(Club.id) == col(Player.club_id))
        .join(PlayerCard, col(PlayerCard.player_id) == col(Player.id))
        .where(col(PlayerCard.matches) > 0)
    )
    if club_id is None and anonymous:
        include_hidden = False
    elif club_id is not None and is_anonymous_for(access, anonymous, club_id):
        # Nothing that names: no hidden profile, no search by club.
        include_hidden = False
        club_id = None
    if not include_hidden:
        query = query.where(col(Player.visible) == True)
    if sport:
        query = query.where(col(Player.sport) == sport)
    if position:
        # "FB" is any full-back, "FB:left" the left-backs only.
        position_key, _, variant_key = position.partition(":")
        query = query.where(col(Player.position) == position_key)
        if variant_key:
            query = query.where(col(Player.position_variant) == variant_key)
    if club_id:
        query = query.where(col(Player.club_id) == club_id)
    if region:
        query = query.where(col(Club.region) == region)
    if min_overall:
        # What is shown is rounded: 69.5 reads 70.
        query = query.where(col(PlayerCard.overall) >= min_overall - 0.5)
    if max_age:
        query = query.where(col(Player.birth_date) > _born_after(max_age))
    if q and q.strip():
        pattern = f"%{q.strip().lower()}%"
        by_region = func.lower(col(Club.region)).like(pattern)
        by_name = or_(
            func.lower(col(Player.first_name) + " " + col(Player.last_name)).like(pattern),
            func.lower(col(Club.name)).like(pattern),
            func.lower(col(Club.city)).like(pattern),
        )
        if not anonymous:
            query = query.where(or_(by_name, by_region))
        elif named_club is not None:
            # By name only among the players this viewer reads named.
            query = query.where(or_(by_region, and_(col(Player.club_id) == named_club, by_name)))
        else:
            # A search by name would tell who is behind a card.
            query = query.where(by_region)
    order = SORTS.get(sort, SORTS["overall"])
    query = query.order_by(*order, col(Player.id))
    # The profile and the attribute minimums read the attributes of the card
    # (JSON): filtered here, the limit applied after.
    by_card = bool(profile) or bool(attribute_minimums)
    rows = db.execute(query if by_card else query.limit(limit)).all()
    views = [
        player_view(player, club, card, is_anonymous_for(access, anonymous, club.id))
        for player, club, card in rows
    ]
    if profile:
        views = [v for v in views if (v["card"]["profile"] or {}).get("key") == profile]
    for name, minimum in (attribute_minimums or {}).items():
        # Shown rounded: a card that reads 70 meets a minimum of 70.
        views = [v for v in views if v["card"]["attributes"].get(name, -1) >= minimum]
    return views[:limit]


def get_player(db: Session, player_id: int) -> tuple[Player, Club, PlayerCard | None]:
    player = db.get(Player, player_id)
    if player is None:
        raise NotFoundError("Player not found")
    club = db.get(Club, player.club_id)
    if club is None:
        raise NotFoundError("Player not found")
    return player, club, db.get(PlayerCard, player_id)


def _season(sport_key: str, rows: list[PlayerMatchStats]) -> dict[str, Any]:
    """The statistics of the analysed matches, each summed, averaged or kept
    at its best as the sport says."""
    totals: dict[str, float] = {}
    for stat in SPORTS[sport_key].stats:
        values = [row.stats.get(stat.key, 0) for row in rows]
        if not values:
            totals[stat.key] = 0
        elif stat.agg == "avg":
            totals[stat.key] = round(sum(values) / len(values), 1)
        elif stat.agg == "max":
            totals[stat.key] = round(max(values), 1)
        else:
            totals[stat.key] = round(sum(values), 1)
    return {
        "matches": len(rows),
        "minutes": sum(row.minutes for row in rows),
        "average_rating": round(sum(r.rating for r in rows) / len(rows), 1) if rows else None,
        "totals": totals,
    }


def get_profile(
    db: Session,
    player_id: int,
    *,
    viewer: str = "club",
    anonymous: bool = False,
    access: "Access | None" = None,
) -> dict[str, Any]:
    """A player's page. Locked (anonymous, no match log, no highlights, no
    opponent) for a free recruiter, and for a club or a player reading
    another club's player."""
    player, club, card = get_player(db, player_id)
    if access is not None:
        viewer = access.viewer
    anonymous = is_anonymous_for(access, anonymous, club.id)
    if (viewer == RECRUITER or anonymous) and not player.visible:
        # A profile its player does not show does not exist for a recruiter,
        # nor for another club.
        raise NotFoundError("Player not found")
    sport = SPORTS[player.sport]
    labels = {event.key: event.label for event in sport.events}

    def opponent(match: Match) -> str:
        return HIDDEN_OPPONENT if anonymous else match.opponent

    played = db.execute(
        select(PlayerMatchStats, Match)
        .join(Match, col(Match.id) == col(PlayerMatchStats.match_id))
        .where(col(PlayerMatchStats.player_id) == player_id)
        .order_by(col(Match.match_date), col(Match.id))
    ).all()
    snapshots = {
        snapshot.match_id: snapshot
        for snapshot in db.scalars(
            select(CardSnapshot).where(col(CardSnapshot.player_id) == player_id)
        ).all()
    }
    history = [
        {
            "match_id": match.id,
            "date": match.match_date.isoformat(),
            "opponent": opponent(match),
            "overall": round(snapshots[match.id].overall, 1),
            "attributes": {k: round(v) for k, v in snapshots[match.id].attributes.items()},
        }
        for _, match in played
        if match.id in snapshots
    ]
    matches = [
        {
            "match_id": match.id,
            "date": match.match_date.isoformat(),
            "opponent": opponent(match),
            "home": match.home,
            "competition": match.competition,
            "score_for": match.score_for,
            "score_against": match.score_against,
            "minutes": row.minutes,
            "rating": row.rating,
            "stats": row.stats,
            "overall_after": round(row.overall_after),
            "delta": (
                round(row.overall_after) - round(row.overall_before)
                if row.overall_before is not None
                else None
            ),
        }
        for row, match in reversed(played)
        # The match log names the opponents and the scores: not on a locked page.
        if not anonymous
    ]

    highlights: list[dict[str, Any]] = []
    if not anonymous:
        events = db.execute(
            select(MatchEvent, Match)
            .join(Match, col(Match.id) == col(MatchEvent.match_id))
            .where(col(MatchEvent.player_id) == player_id, col(MatchEvent.highlight) == True)
            .order_by(col(Match.match_date).desc(), col(MatchEvent.minute))
            .limit(14)
        ).all()
        highlights = [
            {
                "id": event.id,
                "match_id": match.id,
                "date": match.match_date.isoformat(),
                "opponent": match.opponent,
                "home": match.home,
                "minute": event.minute,
                "t": event.t,
                "type": event.type,
                "label": labels.get(event.type, event.type),
                "has_video": match.video_file is not None,
            }
            for event, match in events
        ]

    rank = None
    if card is not None and card.matches:
        better = db.scalar(
            select(func.count())
            .select_from(PlayerCard)
            .join(Player, col(Player.id) == col(PlayerCard.player_id))
            .where(col(Player.sport) == player.sport, col(PlayerCard.overall) > card.overall)
        )
        total = db.scalar(
            select(func.count())
            .select_from(PlayerCard)
            .join(Player, col(Player.id) == col(PlayerCard.player_id))
            .where(col(Player.sport) == player.sport)
        )
        rank = {"position": (better or 0) + 1, "total": total or 0}

    profile: dict[str, Any] = {
        "player": player_view(player, club, card, anonymous),
        "locked": anonymous,
        "lock": (LOCK_PLAN if viewer == RECRUITER else LOCK_OTHER_CLUB) if anonymous else None,
        "history": history,
        "season": _season(player.sport, [row for row, _ in played]),
        "matches": matches,
        "highlights": highlights,
        "rank": rank,
        # Where the player plays: the season for everyone, each match (its
        # date and opponent) only on an unlocked page.
        "heatmaps": profile_heatmaps([(row, match) for row, match in played], locked=anonymous),
    }
    if viewer == RECRUITER:
        request = db.scalars(
            select(ContactRequest)
            .where(col(ContactRequest.player_id) == player_id)
            .order_by(col(ContactRequest.id).desc())
        ).first()
        profile["contact"] = {"id": request.id, "status": request.status} if request else None
    return profile


def set_visibility(db: Session, player_id: int, visible: bool) -> dict[str, Any]:
    player, club, card = get_player(db, player_id)
    player.visible = visible
    db.commit()
    return player_view(player, club, card)
