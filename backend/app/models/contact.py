from datetime import datetime

from sqlmodel import Field, SQLModel

from app.models.base import now

PENDING = "pending"
ACCEPTED = "accepted"
DECLINED = "declined"


class ContactRequest(SQLModel, table=True):
    """A recruiter asks to get in touch with a player. The player answers:
    the club's contact is given to the recruiter only once accepted."""

    __tablename__ = "contact_requests"

    id: int | None = Field(default=None, primary_key=True)
    player_id: int = Field(foreign_key="players.id", index=True)
    message: str = Field(max_length=1000)
    status: str = Field(default=PENDING, max_length=20)
    created_at: datetime = Field(default_factory=now)
    responded_at: datetime | None = None
