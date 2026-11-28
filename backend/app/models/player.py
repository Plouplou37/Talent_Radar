from datetime import date, datetime

from sqlmodel import Field, SQLModel

from app.models.base import now


class Player(SQLModel, table=True):
    __tablename__ = "players"

    id: int | None = Field(default=None, primary_key=True)
    club_id: int = Field(foreign_key="clubs.id", index=True)
    sport: str = Field(index=True, max_length=30)
    first_name: str = Field(max_length=60)
    last_name: str = Field(max_length=60)
    birth_date: date
    position: str = Field(max_length=4)
    jersey_number: int
    height_cm: int
    # Strong foot or hand.
    side: str = Field(default="Right", max_length=10)
    nationality: str = Field(default="FR", max_length=2)
    # The player's consent: a profile that is not visible is shown to the
    # player and the club only, never to recruiters.
    visible: bool = True
    created_at: datetime = Field(default_factory=now)
