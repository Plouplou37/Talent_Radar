from fastapi import APIRouter

from app.demo import seed

router = APIRouter()


@router.post("/reset")
def reset_demo() -> dict[str, str]:
    """Drop everything, the footage included, and load the demo data again."""
    seed.reset()
    return {"status": "ok"}
