"""The AI scout: a recruiter describes the player they need in plain words.

1. OpenAI reads the brief against the catalogue of the platform (sports,
   attributes, positions and sides, player types, regions, sorts) and answers
   with the filters the Discover page already supports.
2. Those filters are checked here, field by field: the model's answer is never
   used as is.
3. The real cards are searched with them (`players.list_players`); when too
   few answer, the filters are relaxed one at a time, and each relaxation is
   said.
4. OpenAI ranks the best candidates and writes one reason per player.

Privacy: no player name, club name nor city is ever sent to OpenAI. A
candidate goes out as its anonymous code (`FB-4240`) with what its card says:
sport, position, age, league level and its coefficient, region, team
category, overall, potential, tier, profile, the six attributes, the matches
analysed and a few headline season statistics.
"""

import json
import logging
import unicodedata
from dataclasses import dataclass, field, replace
from typing import Any

from openai import OpenAI
from sqlalchemy.orm import Session
from sqlmodel import col, select

from app.core.config import settings
from app.core.exceptions import (
    ExternalServiceError,
    InvalidRequestError,
    ServiceUnavailableError,
)
from app.core.sports import PROFILES, SPORTS, variant_of, variants_of
from app.models import Club, PlayerMatchStats
from app.services import players

logger = logging.getLogger(__name__)

SORTS = ("overall", "potential", "rising", "youngest")
QUERY_MIN, QUERY_MAX = 3, 500
ATTRIBUTE_MIN, ATTRIBUTE_MAX = 50, 85
AGE_MIN, AGE_MAX = 5, 80
# Searched, then relaxed until at least this many cards answer.
SEARCH_LIMIT = 60
ENOUGH = 2
# Sent to the model for ranking, and kept by it.
CANDIDATES = 12
PICKS = 6
REASON_MAX_WORDS = 30

QUERY_ERROR = "Describe the player you are looking for in a few words"
NO_KEY_ERROR = "The AI scout needs an OpenAI API key (OPENAI_API_KEY in backend/.env)"
FAILED_ERROR = "The AI scout could not answer. Try again in a moment."


# --- OpenAI -------------------------------------------------------------------


def _api_key() -> str | None:
    key = settings.openai_api_key
    value = key.get_secret_value().strip() if key else ""
    return value or None


def enabled() -> bool:
    """Whether the AI scout is set up: an OpenAI key is set."""
    return _api_key() is not None


def _ask_model(name: str, system: str, user: str, schema: dict[str, Any]) -> dict[str, Any]:
    """One call to OpenAI's Responses API, its answer held to a strict JSON
    schema. Every call of the AI scout goes through here (tests replace it).
    Any failure is logged and becomes one generic error for the client."""
    key = _api_key()
    if key is None:
        raise ServiceUnavailableError(NO_KEY_ERROR)
    try:
        client = OpenAI(api_key=key, timeout=settings.ai_timeout_seconds, max_retries=1)
        response = client.responses.create(
            model=settings.openai_model,
            input=[
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            text={
                "format": {"type": "json_schema", "name": name, "schema": schema, "strict": True}
            },
        )
        answer = json.loads(response.output_text)
        if not isinstance(answer, dict) or not set(schema["required"]) <= answer.keys():
            raise ValueError("the answer does not follow the schema")
    except Exception as error:
        logger.exception("AI scout: the %s call to OpenAI failed", name)
        raise ExternalServiceError(FAILED_ERROR) from error
    return answer


# --- Catalogue ----------------------------------------------------------------


def _regions(db: Session) -> list[str]:
    return list(db.scalars(select(col(Club.region)).distinct().order_by(col(Club.region))).all())


def _catalogue(regions: list[str]) -> dict[str, Any]:
    """What the model may choose from, and nothing else."""
    return {
        "sports": [
            {
                "key": sport.key,
                "name": sport.name,
                "attributes": [{"key": a.key, "label": a.label} for a in sport.attributes],
                "positions": [
                    {
                        "key": p.key,
                        "label": p.label,
                        "variants": [
                            {"key": f"{p.key}:{v.key}", "label": v.label}
                            for v in variants_of(sport.key, p.key)
                        ],
                    }
                    for p in sport.positions
                ],
            }
            for sport in SPORTS.values()
        ],
        "profiles": [{"key": key, "label": label, "hint": hint} for key, label, hint in PROFILES],
        "regions": regions,
        "sorts": list(SORTS),
    }


# --- Interpret ----------------------------------------------------------------

INTERPRET_SYSTEM = f"""You are a scouting assistant for Talent Radar, a platform of rating cards for amateur athletes.
A recruiter describes the player they need. Map their words to the catalogue you are given, and only to it: use its keys exactly.
Leave a field null (or the list empty) rather than guess. Positions are "KEY" (any side) or "KEY:variant" (one side or speciality) of the chosen sport.
Set attribute minimums, between {ATTRIBUTE_MIN} and {ATTRIBUTE_MAX}, only for the qualities the recruiter asked for, with attribute keys of the chosen sport.
"Young", "prospect" or "for the future" means sort "potential" (or "youngest" when age is what matters); otherwise sort "overall", or "rising" for a player in form.
Set a profile only when the recruiter describes a style of play in so many words ("defensive", "creative", "athletic", "complete"); never infer it from the position: a striker is not necessarily "attacking", a centre-back not necessarily "defensive".
If the sport is not said but a position makes it clear, set the sport. Set a region only if the recruiter names one of the catalogue.
Write the summary as one short sentence restating the need, in English, even if the brief is in another language."""

INTERPRET_SCHEMA: dict[str, Any] = {
    "type": "object",
    "additionalProperties": False,
    "required": [
        "summary",
        "sport",
        "position",
        "profile",
        "attribute_minimums",
        "max_age",
        "min_overall",
        "region",
        "sort",
    ],
    "properties": {
        "summary": {"type": "string"},
        "sport": {"type": ["string", "null"]},
        "position": {"type": ["string", "null"]},
        "profile": {"type": ["string", "null"]},
        "attribute_minimums": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": ["key", "min"],
                "properties": {"key": {"type": "string"}, "min": {"type": "integer"}},
            },
        },
        "max_age": {"type": ["integer", "null"]},
        "min_overall": {"type": ["integer", "null"]},
        "region": {"type": ["string", "null"]},
        "sort": {"type": "string", "enum": list(SORTS)},
    },
}


@dataclass(frozen=True)
class Filters:
    """The filters of the Discover page."""

    sport: str | None = None
    # "FB" or "FB:left".
    position: str | None = None
    profile: str | None = None
    # In the order of the sport's attributes.
    attributes: dict[str, int] = field(default_factory=dict)
    max_age: int | None = None
    min_overall: int | None = None
    region: str | None = None
    sort: str = "overall"


def _fold(text: str) -> str:
    """Lowercase, without accents: "Rhône" matches "rhone"."""
    decomposed = unicodedata.normalize("NFKD", text)
    return "".join(c for c in decomposed if not unicodedata.combining(c)).strip().lower()


def _int(value: Any, low: int, high: int) -> int | None:
    if isinstance(value, bool) or not isinstance(value, int | float):
        return None
    return max(low, min(high, int(value)))


def _attribute_label(sport_key: str | None, key: str) -> str:
    sports = [SPORTS[sport_key]] if sport_key else list(SPORTS.values())
    for sport in sports:
        for attribute in sport.attributes:
            if attribute.key == key:
                return attribute.label
    return key


def _position_label(sport_key: str, position: str) -> str:
    key, _, variant_key = position.partition(":")
    variant = variant_of(sport_key, key, variant_key or None)
    return variant.label if variant else SPORTS[sport_key].position(key).label


def _validate(answer: dict[str, Any], regions: list[str]) -> Filters:
    """The model's filters, kept only where they mean something here."""
    sport_key = answer.get("sport")
    sport_key = _fold(sport_key) if isinstance(sport_key, str) else None
    sport = SPORTS.get(sport_key or "")

    position = None
    raw_position = answer.get("position")
    if isinstance(raw_position, str) and raw_position.strip():
        key, _, variant_key = raw_position.strip().partition(":")
        key, variant_key = key.strip().upper(), variant_key.strip().lower()
        if sport is None:
            # The sport left out, but only one sport has this position (and
            # this side: a left-back is a footballer, a rugby full-back is not).
            owners = [
                s
                for s in SPORTS.values()
                if any(p.key == key for p in s.positions)
                and (not variant_key or variant_of(s.key, key, variant_key))
            ]
            sport = owners[0] if len(owners) == 1 else None
        if sport is not None and any(p.key == key for p in sport.positions):
            position = key
            if variant_of(sport.key, key, variant_key):
                position = f"{key}:{variant_key}"

    profile = answer.get("profile")
    profiles = {key for key, _, _ in PROFILES}
    profile = profile if isinstance(profile, str) and profile in profiles else None

    # Attributes of the sport; without a sport, of any sport.
    known = (
        sport.attribute_keys
        if sport
        else list(dict.fromkeys(a.key for s in SPORTS.values() for a in s.attributes))
    )
    wanted: dict[str, int] = {}
    for item in answer.get("attribute_minimums") or []:
        if not isinstance(item, dict):
            continue
        key, minimum = item.get("key"), _int(item.get("min"), ATTRIBUTE_MIN, ATTRIBUTE_MAX)
        if isinstance(key, str) and key in known and minimum is not None:
            wanted[key] = minimum
    attributes = {key: wanted[key] for key in known if key in wanted}

    region = answer.get("region")
    region = (
        next((r for r in regions if _fold(r) == _fold(region)), None)
        if isinstance(region, str)
        else None
    )
    sort = answer.get("sort")
    min_overall = _int(answer.get("min_overall"), 0, 99)
    return Filters(
        sport=sport.key if sport else None,
        position=position,
        profile=profile,
        attributes=attributes,
        max_age=_int(answer.get("max_age"), AGE_MIN, AGE_MAX),
        min_overall=min_overall or None,
        region=region,
        sort=sort if sort in SORTS else "overall",
    )


# --- Search and relax ---------------------------------------------------------


def _search(
    db: Session, filters: Filters, anonymous: bool, access: Any = None
) -> list[dict[str, Any]]:
    return players.list_players(
        db,
        sport=filters.sport,
        position=filters.position,
        region=filters.region,
        min_overall=filters.min_overall,
        max_age=filters.max_age,
        sort=filters.sort,
        profile=filters.profile,
        attribute_minimums=filters.attributes,
        include_hidden=False,
        anonymous=anonymous,
        access=access,
        limit=SEARCH_LIMIT,
    )


Relaxation = tuple[Filters, list[str]] | None


def _lower_attributes(f: Filters) -> Relaxation:
    if not f.attributes:
        return None
    lowered = {key: max(0, value - 5) for key, value in f.attributes.items()}
    said = [
        f"{_attribute_label(f.sport, key)} minimum lowered to {value}."
        for key, value in lowered.items()
    ]
    return replace(f, attributes=lowered), said


def _drop_attribute(f: Filters) -> Relaxation:
    """The lowest minimum first: the one the recruiter cared least about."""
    if not f.attributes:
        return None
    key = min(f.attributes, key=lambda k: f.attributes[k])
    rest = {k: v for k, v in f.attributes.items() if k != key}
    return replace(f, attributes=rest), [f"Dropped the {_attribute_label(f.sport, key)} minimum."]


def _drop_min_overall(f: Filters) -> Relaxation:
    if f.min_overall is None:
        return None
    return replace(f, min_overall=None), [f"Dropped the minimum overall of {f.min_overall}."]


def _drop_region(f: Filters) -> Relaxation:
    if f.region is None:
        return None
    return replace(f, region=None), ["Widened to any region."]


def _drop_profile(f: Filters) -> Relaxation:
    if f.profile is None:
        return None
    return replace(f, profile=None), ["Widened to any type of player."]


def _widen_variant(f: Filters) -> Relaxation:
    if f.sport is None or f.position is None or ":" not in f.position:
        return None
    key = f.position.partition(":")[0]
    label = SPORTS[f.sport].position(key).label
    return replace(f, position=key), [f"Widened to any {label.lower()}, either side."]


def _raise_age(f: Filters) -> Relaxation:
    if f.max_age is None:
        return None
    age = min(AGE_MAX, f.max_age + 2)
    return replace(f, max_age=age), [f"Age limit raised to {age}."]


def _drop_age(f: Filters) -> Relaxation:
    if f.max_age is None:
        return None
    return replace(f, max_age=None), ["Dropped the age limit."]


# In order; a step marked True is applied again while it can be.
RELAXATIONS = (
    (_lower_attributes, False),
    (_drop_attribute, True),
    (_drop_min_overall, False),
    (_drop_region, False),
    (_drop_profile, False),
    (_widen_variant, False),
    (_raise_age, False),
    (_drop_age, False),
    # The position asked for is never dropped: a recruiter looking for a
    # flanker wants flankers, even fewer of them, not the best other players.
)


def _search_relaxed(
    db: Session, filters: Filters, anonymous: bool, access: Any = None
) -> tuple[Filters, list[dict[str, Any]], list[str]]:
    """The cards found, relaxing one constraint at a time until enough answer."""
    found = _search(db, filters, anonymous, access)
    relaxed: list[str] = []
    step = 0
    while len(found) < ENOUGH and step < len(RELAXATIONS):
        relax, repeat = RELAXATIONS[step]
        result = relax(filters)
        if result is None:
            step += 1
            continue
        filters, said = result
        relaxed.extend(said)
        found = _search(db, filters, anonymous, access)
        if not repeat:
            step += 1
    if relaxed:
        relaxed[0] = f"No exact match: {relaxed[0]}"
    return filters, found, relaxed


# --- Rank ---------------------------------------------------------------------

RANK_SYSTEM = """You are a scouting assistant for Talent Radar. You are given a recruiter's need and anonymous candidate cards, each known only by its code.
Pick the best candidates for the need, at most 6, best first. For each, write one reason of at most 22 words, concrete: cite the attributes, numbers or trend that match the need.
Use only the facts given; invent nothing, and never name a player, a club or a city. Use the candidates' codes exactly as given. Write in English."""

RANK_SCHEMA: dict[str, Any] = {
    "type": "object",
    "additionalProperties": False,
    "required": ["picks"],
    "properties": {
        "picks": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": ["code", "reason"],
                "properties": {"code": {"type": "string"}, "reason": {"type": "string"}},
            },
        }
    },
}


def _headline_stats(db: Session, views: list[dict[str, Any]]) -> dict[int, dict[str, float]]:
    """Per player, the headline statistics of the season (one query)."""
    ids = [view["id"] for view in views]
    rows = db.scalars(select(PlayerMatchStats).where(col(PlayerMatchStats.player_id).in_(ids)))
    by_player: dict[int, list[dict[str, float]]] = {}
    for row in rows:
        by_player.setdefault(row.player_id, []).append(row.stats)
    sport_of = {view["id"]: view["sport"] for view in views}
    season: dict[int, dict[str, float]] = {}
    for player_id, matches in by_player.items():
        totals: dict[str, float] = {}
        for stat in SPORTS[sport_of[player_id]].stats:
            if not stat.headline:
                continue
            values = [match.get(stat.key, 0) for match in matches]
            if stat.agg == "avg":
                value = sum(values) / len(values)
            elif stat.agg == "max":
                value = max(values)
            else:
                value = sum(values)
            label = f"{stat.label} ({stat.unit})" if stat.unit else stat.label
            totals[label] = round(value, 1)
        season[player_id] = totals
    return season


def _candidate(view: dict[str, Any], season: dict[str, float]) -> dict[str, Any]:
    """A card as the model reads it: nothing that names the player or his club."""
    card = view["card"]
    sport = SPORTS[view["sport"]]
    labels = {a.key: a.label for a in sport.attributes}
    club = view["club"]
    return {
        "code": view["code"],
        "sport": sport.name,
        "position": view["position_label"],
        "age": view["age"],
        "team": club["category"],
        "league_level": club["level"],
        "league_coefficient": club["level_coef"],
        "region": club["region"],
        "overall": card["overall"],
        "potential": card["potential"],
        "tier": card["tier"],
        "profile": (card.get("profile") or {}).get("label"),
        "attributes": {labels.get(k, k): v for k, v in card["attributes"].items()},
        "matches_analysed": card["matches"],
        "overall_change_last_match": card["delta"],
        "season": season,
    }


def _reason(text: Any) -> str | None:
    if not isinstance(text, str) or not text.strip():
        return None
    words = text.split()
    if len(words) > REASON_MAX_WORDS:
        return " ".join(words[:REASON_MAX_WORDS]).rstrip(",;:") + "…"
    return " ".join(words)


def _rank(db: Session, summary: str, found: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The best candidates, in the model's order, each with its reason."""
    if not found:
        return []
    candidates = found[:CANDIDATES]
    season = _headline_stats(db, candidates)
    user = json.dumps(
        {
            "need": summary,
            "candidates": [_candidate(v, season.get(v["id"], {})) for v in candidates],
        },
        ensure_ascii=False,
    )
    answer = _ask_model("talent_radar_ranking", RANK_SYSTEM, user, RANK_SCHEMA)
    by_code = {view["code"]: view for view in candidates}
    picked: list[dict[str, Any]] = []
    for pick in answer.get("picks") or []:
        if not isinstance(pick, dict):
            continue
        view = by_code.pop(str(pick.get("code", "")).strip(), None)
        if view is not None:
            picked.append({**view, "ai_reason": _reason(pick.get("reason"))})
        if len(picked) == PICKS:
            break
    if not picked:
        return [{**view, "ai_reason": None} for view in candidates[:PICKS]]
    return picked


# --- Result -------------------------------------------------------------------


def _url_filters(f: Filters) -> dict[str, Any]:
    """The filters in the shape of the Discover page's query string."""
    return {
        "sport": f.sport,
        "position": f.position,
        "profile": f.profile,
        "attrs": ",".join(f"{k}:{v}" for k, v in f.attributes.items()) or None,
        "max_age": f.max_age,
        "min_overall": f.min_overall,
        "region": f.region,
        "sort": f.sort,
    }


def _applied(f: Filters) -> list[dict[str, str]]:
    """The filters in words, as the interface shows them."""
    applied: list[dict[str, str]] = []
    if f.sport:
        applied.append({"key": "sport", "label": SPORTS[f.sport].name})
        if f.position:
            applied.append({"key": "position", "label": _position_label(f.sport, f.position)})
    if f.profile:
        label = next(label for key, label, _ in PROFILES if key == f.profile)
        applied.append({"key": "profile", "label": label})
    for key, value in f.attributes.items():
        applied.append(
            {"key": f"attr:{key}", "label": f"{_attribute_label(f.sport, key)} ≥ {value}"}
        )
    if f.max_age is not None:
        applied.append({"key": "max_age", "label": f"{f.max_age} and under"})
    if f.min_overall is not None:
        applied.append({"key": "min_overall", "label": f"Overall ≥ {f.min_overall}"})
    if f.region:
        applied.append({"key": "region", "label": f.region})
    return applied


def search(db: Session, query: str, *, anonymous: bool, access: Any = None) -> dict[str, Any]:
    """The AI scout, end to end. Anonymous players for a recruiter without
    the package, exactly as the Discover page shows them."""
    query = (query or "").strip()
    if not QUERY_MIN <= len(query) <= QUERY_MAX:
        raise InvalidRequestError(QUERY_ERROR)
    if not enabled():
        raise ServiceUnavailableError(NO_KEY_ERROR)

    regions = _regions(db)
    catalogue = json.dumps(_catalogue(regions), ensure_ascii=False)
    user = f"Catalogue:\n{catalogue}\n\nThe recruiter's brief:\n{query}"
    answer = _ask_model("talent_radar_filters", INTERPRET_SYSTEM, user, INTERPRET_SCHEMA)
    filters = _validate(answer, regions)
    summary = answer.get("summary")
    summary = summary.strip() if isinstance(summary, str) and summary.strip() else query

    # With `access`, each player is named or anonymous as this viewer may
    # read him (a club names its own squad); never what goes to the model.
    filters, found, relaxed = _search_relaxed(db, filters, anonymous, access)
    ranked = _rank(db, summary, found)
    logger.info(
        "AI scout: %s cards found, %s relaxations, %s ranked", len(found), len(relaxed), len(ranked)
    )
    return {
        "query": query,
        "summary": summary,
        "model": settings.openai_model,
        "filters": _url_filters(filters),
        "applied": _applied(filters),
        "relaxed": relaxed,
        "players": ranked,
    }
