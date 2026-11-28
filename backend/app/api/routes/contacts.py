from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.services import contacts

router = APIRouter()


class ContactIn(BaseModel):
    player_id: int
    message: str = ""


class RespondIn(BaseModel):
    accept: bool


@router.post("/recruiter/contacts")
def create_contact(body: ContactIn, db: Session = Depends(get_db)) -> dict[str, Any]:
    """Ask to get in touch with a player: part of the paid package (402)."""
    return contacts.create(db, body.player_id, body.message)


@router.get("/recruiter/contacts")
def list_contacts(db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    return contacts.list_for_recruiter(db)


@router.get("/players/{player_id}/contacts")
def get_inbox(player_id: int, db: Session = Depends(get_db)) -> list[dict[str, Any]]:
    """The requests a player received."""
    return contacts.inbox(db, player_id)


@router.post("/contacts/{contact_id}/respond")
def respond(contact_id: int, body: RespondIn, db: Session = Depends(get_db)) -> dict[str, Any]:
    return contacts.respond(db, contact_id, body.accept)
