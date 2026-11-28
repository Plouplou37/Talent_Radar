"""What the models share."""

from datetime import UTC, datetime
from typing import Any

from sqlalchemy import JSON, Column
from sqlmodel import Field


def now() -> datetime:
    return datetime.now(UTC)


def json_field(default_factory: Any = dict) -> Any:
    """A JSON column. Assign a new value to change it: a change made inside the
    stored dict or list is not seen by the session."""
    return Field(default_factory=default_factory, sa_column=Column(JSON, nullable=False))
