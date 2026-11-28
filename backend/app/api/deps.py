"""What the routes share: the database session, and who is looking.

There is no sign-in in this demo: the interface says which role it shows
(`?viewer=recruiter|club|player`), and the routes read it through `get_access`.

Anonymity is decided per player, by the club he plays for:

- a recruiter on Scout Pro reads every player by name;
- a recruiter on the free plan reads every player anonymous;
- a club, or one of its players, reads its own club by name and every other
  player anonymous, exactly as a free recruiter does. Otherwise a club, which
  never pays, would be a way round Scout Pro.
"""

from dataclasses import dataclass

from fastapi import Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.services import clubs, recruiter

VIEWERS = ("recruiter", "club", "player")

__all__ = ["Access", "get_access", "get_db", "optional_int"]


@dataclass(frozen=True)
class Access:
    viewer: str
    # Players are shown without their name nor their club, except those of
    # `own_club_id`: true for a free recruiter, a club and a player.
    anonymous: bool
    # The club this viewer belongs to (a club or a player), None for a recruiter.
    own_club_id: int | None = None

    @property
    def is_recruiter(self) -> bool:
        return self.viewer == "recruiter"

    @property
    def needs_upgrade(self) -> bool:
        """What is locked is locked by the plan: a free recruiter, who can
        unlock it with Scout Pro. A club is locked out of other clubs for
        good."""
        return self.is_recruiter and self.anonymous

    def anonymous_for(self, club_id: int | None) -> bool:
        """Whether the players of this club are shown anonymous to this viewer."""
        return self.anonymous and club_id != self.own_club_id

    def owns(self, club_id: int | None) -> bool:
        """Whether this viewer is that club, or one of its players."""
        return self.own_club_id is not None and club_id == self.own_club_id


def get_access(viewer: str = Query("club"), db: Session = Depends(get_db)) -> Access:
    viewer = viewer if viewer in VIEWERS else "club"
    if viewer == "recruiter":
        return Access(viewer=viewer, anonymous=recruiter.is_anonymous(db, viewer))
    # The club and the player of the demo: the same rule as `GET /api/meta`
    # personas (the first club, and its first player).
    return Access(viewer=viewer, anonymous=True, own_club_id=clubs.persona_club_id(db))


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
