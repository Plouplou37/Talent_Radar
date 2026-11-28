"""The tables. Importing this package declares all of them."""

from app.models.card import CardSnapshot, PlayerCard
from app.models.club import Club
from app.models.contact import ContactRequest
from app.models.match import AnalysisRun, Match, MatchEvent, PlayerMatchStats
from app.models.player import Player
from app.models.recruiter import Checkout, RecruiterAccount, ShortlistItem
from app.models.simulation import SimulatedTalent

__all__ = [
    "AnalysisRun",
    "CardSnapshot",
    "Checkout",
    "Club",
    "ContactRequest",
    "Match",
    "MatchEvent",
    "Player",
    "PlayerCard",
    "PlayerMatchStats",
    "RecruiterAccount",
    "ShortlistItem",
    "SimulatedTalent",
]
