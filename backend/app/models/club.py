from datetime import datetime

from sqlmodel import Field, SQLModel

from app.models.base import now


class Club(SQLModel, table=True):
    __tablename__ = "clubs"

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(max_length=120)
    short_name: str = Field(max_length=8)
    city: str = Field(max_length=80)
    region: str = Field(max_length=80)
    country: str = Field(default="FR", max_length=2)
    sport: str = Field(index=True, max_length=30)
    # The team that plays: "U19 Men", "Senior Women"...
    category: str = Field(max_length=40)
    # The league, and how its level compares with the top amateur level (1.0):
    # the ratings of a match are multiplied by it (engine/pipeline.py).
    level: str = Field(max_length=60)
    level_coef: float = 1.0
    color: str = Field(default="#8AB4FF", max_length=7)
    created_at: datetime = Field(default_factory=now)
