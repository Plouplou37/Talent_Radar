"""Contact requests: a recruiter asks, the player answers.

Asking is part of the paid package. The club's contact goes to the recruiter
only once the player has accepted.
"""

import re
import unicodedata
from typing import Any

from sqlalchemy.orm import Session
from sqlmodel import col, select

from app.core.exceptions import NotFoundError, PaymentRequiredError
from app.models import Club, ContactRequest, Player, PlayerCard
from app.models.base import now
from app.models.contact import ACCEPTED, DECLINED, PENDING
from app.models.recruiter import PRO
from app.services import recruiter
from app.services.players import get_player, player_view

DEFAULT_MESSAGE = "We follow your matches and would like to get in touch."


def _slug(name: str) -> str:
    plain = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", plain.lower()).strip("-") or "club"


def _base(request: ContactRequest) -> dict[str, Any]:
    return {
        "id": request.id,
        "status": request.status,
        "message": request.message,
        "created_at": request.created_at.isoformat(),
        "responded_at": request.responded_at.isoformat() if request.responded_at else None,
    }


def recruiter_view(
    request: ContactRequest, player: Player, club: Club, card: PlayerCard | None
) -> dict[str, Any]:
    """A request as its recruiter reads it: the player, named, and how to
    reach the club once accepted."""
    contact = None
    if request.status == ACCEPTED:
        contact = {"club": club.name, "email": f"contact@{_slug(club.name)}.example"}
    return {**_base(request), "player": player_view(player, club, card), "contact": contact}


def inbox_view(db: Session, request: ContactRequest) -> dict[str, Any]:
    """A request as the player reads it: who asks."""
    account = recruiter.get_account(db)
    return {
        **_base(request),
        "recruiter": {"name": account.name, "organisation": account.organisation},
    }


def create(db: Session, player_id: int, message: str) -> dict[str, Any]:
    if recruiter.get_account(db).plan != PRO:
        raise PaymentRequiredError("Contacting a player is part of Scout Pro")
    player, club, card = get_player(db, player_id)
    if not player.visible:
        raise NotFoundError("Player not found")
    request = db.scalars(
        select(ContactRequest).where(col(ContactRequest.player_id) == player_id)
    ).first()
    if request is None:
        request = ContactRequest(
            player_id=player_id, message=(message.strip() or DEFAULT_MESSAGE)[:1000]
        )
        db.add(request)
        db.commit()
    return recruiter_view(request, player, club, card)


def list_for_recruiter(db: Session) -> list[dict[str, Any]]:
    rows = db.execute(
        select(ContactRequest, Player, Club, PlayerCard)
        .join(Player, col(Player.id) == col(ContactRequest.player_id))
        .join(Club, col(Club.id) == col(Player.club_id))
        .outerjoin(PlayerCard, col(PlayerCard.player_id) == col(Player.id))
        .order_by(col(ContactRequest.id).desc())
    ).all()
    return [recruiter_view(request, player, club, card) for request, player, club, card in rows]


def inbox(db: Session, player_id: int) -> list[dict[str, Any]]:
    get_player(db, player_id)
    requests = db.scalars(
        select(ContactRequest)
        .where(col(ContactRequest.player_id) == player_id)
        .order_by(col(ContactRequest.id).desc())
    ).all()
    return [inbox_view(db, request) for request in requests]


def respond(db: Session, contact_id: int, accept: bool) -> dict[str, Any]:
    request = db.get(ContactRequest, contact_id)
    if request is None:
        raise NotFoundError("Contact request not found")
    # An answer is given once: a second click changes nothing.
    if request.status == PENDING:
        request.status = ACCEPTED if accept else DECLINED
        request.responded_at = now()
        db.commit()
    return inbox_view(db, request)
