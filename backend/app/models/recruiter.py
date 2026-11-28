from datetime import datetime

from sqlmodel import Field, SQLModel

from app.models.base import now

FREE = "free"
PRO = "pro"


class RecruiterAccount(SQLModel, table=True):
    """The recruiter of the demo: a single account, without sign-in."""

    __tablename__ = "recruiter_accounts"

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(max_length=80)
    organisation: str = Field(max_length=120)
    plan: str = Field(default=FREE, max_length=20)


class ShortlistItem(SQLModel, table=True):
    __tablename__ = "shortlist_items"

    id: int | None = Field(default=None, primary_key=True)
    player_id: int = Field(foreign_key="players.id", unique=True, index=True)
    created_at: datetime = Field(default_factory=now)


class Checkout(SQLModel, table=True):
    """A payment of a package, at the provider (services/payments.py)."""

    __tablename__ = "checkouts"

    id: str = Field(primary_key=True, max_length=32)
    plan: str = Field(max_length=40)
    provider: str = Field(max_length=20)
    # The provider's own reference of the payment, when it has one.
    provider_ref: str | None = Field(default=None, max_length=80)
    amount: str = Field(max_length=12)
    currency: str = Field(default="EUR", max_length=3)
    # open, paid, failed, canceled, expired
    status: str = Field(default="open", max_length=20)
    created_at: datetime = Field(default_factory=now)
