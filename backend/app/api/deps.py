"""What the routes share: the database session, and who is looking.

There is no sign-in in this demo: the interface says which role it shows
(`?viewer=recruiter|club|player`), and the routes read it through `get_access`.
A recruiter who has not paid for the package reads the players anonymous.
"""

from dataclasses import dataclass

from fastapi import Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.services import recruiter

VIEWERS = ("recruiter", "club", "player")

__all__ = ["Access", "get_access", "get_db", "optional_int"]


@dataclass(frozen=True)
class Access:
    viewer: str
    # The players are shown without their name nor their club.
    anonymous: bool

    @property
    def is_recruiter(self) -> bool:
        return self.viewer == "recruiter"


def get_access(viewer: str = Query("club"), db: Session = Depends(get_db)) -> Access:
    viewer = viewer if viewer in VIEWERS else "club"
    return Access(viewer=viewer, anonymous=recruiter.is_anonymous(db, viewer))


def optional_int(value: str | None, low: int | None = None, high: int | None = None) -> int | None:
    """A number of the query string, or None when it is empty or not one: a
    filter left blank by the interface is no filter."""
    if value is None or not value.strip():
        return None
    try:
        number = int(value)
    except ValueError:
        return None
    if low is not None:
        number = max(low, number)
    if high is not None:
        number = min(high, number)
    return number
