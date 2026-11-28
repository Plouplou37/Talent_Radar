"""From the ratings of a match to the card: the rules, the same whatever the
engine that measured the match.

A card moves towards what the matches show, a quarter of the way each time:
one great match does not make a great player, five in a row do.
"""

# A player nobody has seen play starts from here, weighed as a match and a half.
PRIOR = 58.0
PRIOR_WEIGHT = 1.5
# The share of the gap between the card and a full match that the card closes.
ALPHA = 0.25

TIERS = (("elite", 80), ("standout", 70), ("contender", 60), ("prospect", 0))


def apply_match(
    attributes: dict[str, float], matches: int, scores: dict[str, float], share: float
) -> dict[str, float]:
    """The attributes of the card after a match played for `share` of its length."""
    updated: dict[str, float] = {}
    for key, score in scores.items():
        if matches == 0 or key not in attributes:
            updated[key] = (PRIOR * PRIOR_WEIGHT + score) / (PRIOR_WEIGHT + 1)
        else:
            # A few minutes off the bench say less than a full match.
            alpha = ALPHA * (0.4 + 0.6 * share)
            updated[key] = attributes[key] + alpha * (score - attributes[key])
    return {key: round(value, 2) for key, value in updated.items()}


def overall(attributes: dict[str, float], weights: dict[str, float]) -> float:
    """The overall rating: the attributes, weighed for the position."""
    total = sum(weights.values()) or 1.0
    return round(sum(attributes.get(key, PRIOR) * w for key, w in weights.items()) / total, 2)


def tier(overall_rating: float) -> str:
    shown = round(overall_rating)
    for name, floor in TIERS:
        if shown >= floor:
            return name
    return "prospect"


def potential(overall_rating: float, age: int, history: list[float]) -> float:
    """Where the card may get to: the room a young player still has, and the
    slope of the last matches."""
    upside = max(0, 23 - age) * 1.1
    slope = 0.0
    if len(history) >= 2:
        recent = history[-4:]
        slope = (recent[-1] - recent[0]) / (len(recent) - 1)
    momentum = max(0.0, min(5.0, slope * 2.5))
    return round(min(96.0, overall_rating + upside + momentum), 2)
