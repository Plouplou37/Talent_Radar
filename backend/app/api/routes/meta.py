from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlmodel import col, select

from app.api.deps import Access, get_access, get_db
from app.core.config import settings
from app.core.sports import SPORTS, describe
from app.engine.base import get_engine
from app.models import Club, Player
from app.services import ai_scout, overview, payments, recruiter

router = APIRouter()


@router.get("/meta")
def get_meta(db: Session = Depends(get_db)) -> dict[str, Any]:
    """What the interface needs before anything else: the sports, the roles
    of the demo, the package."""
    engine = get_engine()
    # The club and the player of the demo: the first of the data set.
    club_id = db.scalar(select(col(Club.id)).order_by(col(Club.id)).limit(1))
    player_id = db.scalar(
        select(col(Player.id))
        .where(col(Player.club_id) == club_id)
        .order_by(col(Player.id))
        .limit(1)
    )
    account = recruiter.get_account(db)
    regions = db.scalars(select(col(Club.region)).distinct().order_by(col(Club.region))).all()
    return {
        "app_name": settings.app_name,
        "engine": {"name": engine.name, "simulated": engine.simulated},
        "sports": [describe(sport) for sport in SPORTS.values()],
        "personas": {
            "club_id": club_id,
            "player_id": player_id,
            "recruiter": {"name": account.name, "organisation": account.organisation},
        },
        "plans": list(payments.PLANS.values()),
        "payments": {"provider": payments.provider()},
        "regions": list(regions),
        "ai": {"enabled": ai_scout.enabled(), "model": settings.openai_model},
    }


@router.get("/overview")
def get_overview(
    access: Access = Depends(get_access), db: Session = Depends(get_db)
) -> dict[str, Any]:
    return overview.get_overview(db, anonymous=access.anonymous, access=access)
