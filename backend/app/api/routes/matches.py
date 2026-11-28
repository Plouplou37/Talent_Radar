import mimetypes
from datetime import date
from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import Access, get_access, get_db, optional_int
from app.core.exceptions import NotFoundError, PaymentRequiredError
from app.engine import pipeline
from app.services import matches

router = APIRouter()

# A match names its players and its club: a recruiter without the package,
# who reads the players anonymous, does not open it, and a club (or a player)
# opens its own club's matches only.
LOCKED = "Match pages name the players and their club: they are part of Scout Pro"
OTHER_CLUB = "This match belongs to another club"


def _require_named(access: Access, club_id: int | None = None) -> None:
    """Refuse a match whose players this viewer reads anonymous. Without
    `club_id`, refuse only the viewer who reads every club anonymous."""
    if access.needs_upgrade:
        raise PaymentRequiredError(LOCKED)
    if club_id is not None and access.anonymous_for(club_id):
        raise NotFoundError(OTHER_CLUB)


@router.get("")
def list_matches(
    club_id: str | None = None,
    access: Access = Depends(get_access),
    db: Session = Depends(get_db),
) -> list[dict[str, Any]]:
    _require_named(access)
    club = optional_int(club_id, low=1)
    if access.own_club_id is not None and access.anonymous:
        # A club and its players list their own club's matches, whatever is asked.
        club = access.own_club_id
    return matches.list_matches(db, club_id=club)


@router.post("", status_code=201)
def create_match(
    club_id: int = Form(...),
    opponent: str = Form(...),
    match_date: date = Form(...),
    competition: str = Form("League"),
    home: bool = Form(True),
    uploaded_by: str = Form("club"),
    video: UploadFile | None = File(None),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """A match and, when sent, its footage. The analysis is started apart
    (`POST /matches/{id}/analyse`)."""
    has_video = video is not None and bool(video.filename)
    return matches.create_match(
        db,
        club_id=club_id,
        opponent=opponent,
        match_date=match_date,
        competition=competition,
        home=home,
        uploaded_by=uploaded_by,
        video=video.file if video is not None and has_video else None,
        video_name=video.filename if video is not None and has_video else None,
    )


@router.post("/{match_id}/analyse")
def analyse_match(
    match_id: int, background: BackgroundTasks, db: Session = Depends(get_db)
) -> dict[str, Any]:
    """Start the analysis: it runs after the answer, stage by stage, and
    `GET /matches/{id}` follows it."""
    started = matches.start_analysis(db, match_id)
    background.add_task(pipeline.run_in_background, match_id)
    return started


@router.get("/{match_id}")
def get_match(
    match_id: int, access: Access = Depends(get_access), db: Session = Depends(get_db)
) -> dict[str, Any]:
    match, _ = matches.get_match(db, match_id)
    _require_named(access, match.club_id)
    return matches.get_detail(db, match_id)


@router.get("/{match_id}/video")
def get_video(match_id: int, db: Session = Depends(get_db)) -> FileResponse:
    """The footage. FileResponse answers Range requests: the player can jump
    to the moment of an event."""
    path = matches.video_path(db, match_id)
    media_type = mimetypes.guess_type(path.name)[0] or "video/mp4"
    return FileResponse(path, media_type=media_type)
