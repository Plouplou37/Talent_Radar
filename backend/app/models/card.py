from datetime import date, datetime

from sqlmodel import Field, SQLModel

from app.models.base import json_field, now


class PlayerCard(SQLModel, table=True):
    """The card of a player as it stands: updated after every analysed match."""

    __tablename__ = "player_cards"

    player_id: int = Field(foreign_key="players.id", primary_key=True)
    overall: float = 0.0
    potential: float = 0.0
    # Attribute key -> rating out of 100, unrounded.
    attributes: dict[str, float] = json_field()
    matches: int = 0
    # What the last match changed to the overall rating shown.
    delta: int = 0
    tier: str = Field(default="prospect", max_length=20)
    updated_at: datetime = Field(default_factory=now)


class CardSnapshot(SQLModel, table=True):
    """The card after a match: the history a profile draws."""

    __tablename__ = "card_snapshots"

    id: int | None = Field(default=None, primary_key=True)
    player_id: int = Field(foreign_key="players.id", index=True)
    match_id: int = Field(foreign_key="matches.id", index=True)
    match_date: date
    overall: float
    attributes: dict[str, float] = json_field()
