from sqlmodel import Field, SQLModel

from app.models.base import json_field


class SimulatedTalent(SQLModel, table=True):
    """What the simulated engine draws a player's matches from: a level per
    attribute, and how fast it grows from one match to the next.

    Read and written by engine/simulated.py only. An engine that reads the
    footage has no use for it, and this table goes away with the simulation.
    """

    __tablename__ = "simulated_talents"

    player_id: int = Field(foreign_key="players.id", primary_key=True)
    base: dict[str, float] = json_field()
    growth: float = 0.0
