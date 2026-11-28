"""The recruiter: the account of the demo, its package, its shortlist."""

from typing import Any

from sqlalchemy.orm import Session
from sqlmodel import col, select

from app.core.exceptions import NotFoundError
from app.models import Club, Player, PlayerCard, RecruiterAccount, ShortlistItem
from app.models.recruiter import FREE, PRO
from app.services import payments
from app.services.players import RECRUITER, get_player, player_view

DEMO_RECRUITER = {"name": "Jordan Hale", "organisation": "Lakeshore University Athletics"}


def get_account(db: Session) -> RecruiterAccount:
    account = db.scalars(select(RecruiterAccount).order_by(col(RecruiterAccount.id))).first()
    if account is None:
        account = RecruiterAccount(**DEMO_RECRUITER)
        db.add(account)
        db.commit()
    return account


def is_anonymous(db: Session, viewer: str) -> bool:
    """Whether this viewer reads the players without their names: a recruiter
    who has not paid for the package."""
    return viewer == RECRUITER and get_account(db).plan != PRO


def account_view(db: Session) -> dict[str, Any]:
    account = get_account(db)
    shortlist = db.scalars(select(ShortlistItem.player_id).order_by(col(ShortlistItem.id))).all()
    return {
        "name": account.name,
        "organisation": account.organisation,
        "plan": account.plan,
        "shortlist": list(shortlist),
    }


def shortlist(db: Session) -> list[dict[str, Any]]:
    anonymous = is_anonymous(db, RECRUITER)
    rows = db.execute(
        select(Player, Club, PlayerCard)
        .join(ShortlistItem, col(ShortlistItem.player_id) == col(Player.id))
        .join(Club, col(Club.id) == col(Player.club_id))
        .outerjoin(PlayerCard, col(PlayerCard.player_id) == col(Player.id))
        .where(col(Player.visible) == True)
        .order_by(col(ShortlistItem.id).desc())
    ).all()
    return [player_view(player, club, card, anonymous) for player, club, card in rows]


def add_to_shortlist(db: Session, player_id: int) -> dict[str, Any]:
    player, _, _ = get_player(db, player_id)
    if not player.visible:
        raise NotFoundError("Player not found")
    existing = db.scalars(select(ShortlistItem).where(ShortlistItem.player_id == player_id)).first()
    if existing is None:
        db.add(ShortlistItem(player_id=player_id))
        db.commit()
    return account_view(db)


def remove_from_shortlist(db: Session, player_id: int) -> dict[str, Any]:
    existing = db.scalars(select(ShortlistItem).where(ShortlistItem.player_id == player_id)).first()
    if existing is not None:
        db.delete(existing)
        db.commit()
    return account_view(db)


def confirm_checkout(db: Session, order: str) -> dict[str, Any]:
    """Check the order with the provider, and grant the package when paid."""
    checkout = payments.refresh(db, order)
    account = get_account(db)
    if checkout.status == "paid" and account.plan != PRO:
        account.plan = PRO
        db.commit()
    plan = payments.PLANS[checkout.plan]
    return {
        "order": checkout.id,
        "status": checkout.status,
        "provider": checkout.provider,
        "plan": account.plan,
        "package": {"name": plan["name"], "amount": checkout.amount, "currency": checkout.currency},
    }


def reset_plan(db: Session) -> dict[str, Any]:
    account = get_account(db)
    account.plan = FREE
    db.commit()
    return account_view(db)
