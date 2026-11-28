from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import Access, get_access, get_db
from app.services import ai_scout, payments, recruiter

router = APIRouter()


class CheckoutIn(BaseModel):
    plan: str = "scout_pro"
    # The address of the application in the browser: the payer comes back to it.
    return_url: str


class AiSearchIn(BaseModel):
    # The player wanted, in the recruiter's own words.
    query: str = ""


@router.get("")
def get_account(db: Session = Depends(get_db)) -> dict[str, Any]:
    return recruiter.account_view(db)


@router.get("/shortlist")
def get_shortlist(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    return recruiter.shortlist(db)


@router.put("/shortlist/{player_id}")
def add_to_shortlist(player_id: int, db: Session = Depends(get_db)) -> dict[str, Any]:
    return recruiter.add_to_shortlist(db, player_id)


@router.delete("/shortlist/{player_id}")
def remove_from_shortlist(player_id: int, db: Session = Depends(get_db)) -> dict[str, Any]:
    return recruiter.remove_from_shortlist(db, player_id)


@router.post("/checkout")
def create_checkout(body: CheckoutIn, db: Session = Depends(get_db)) -> dict[str, Any]:
    return payments.create_checkout(db, body.plan, body.return_url)


@router.post("/checkout/{order}/pay")
def pay_demo_checkout(order: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    """The "Pay" button of the demo checkout page. Nothing is charged."""
    payments.pay_demo(db, order)
    return recruiter.confirm_checkout(db, order)


@router.get("/checkout/{order}")
def confirm_checkout(order: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    return recruiter.confirm_checkout(db, order)


@router.post("/plan/reset")
def reset_plan(db: Session = Depends(get_db)) -> dict[str, Any]:
    """Back to the free plan, to show the demo again."""
    return recruiter.reset_plan(db)


@router.post("/ai-search")
def ai_search(
    body: AiSearchIn, access: Access = Depends(get_access), db: Session = Depends(get_db)
) -> dict[str, Any]:
    """The AI scout: a brief in plain words, the best cards that answer it."""
    return ai_scout.search(db, body.query, anonymous=access.anonymous, access=access)
