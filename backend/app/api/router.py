from fastapi import APIRouter

from app.api.routes import clubs, contacts, demo, matches, meta, players, recruiter

api_router = APIRouter()

api_router.include_router(meta.router, tags=["meta"])
api_router.include_router(players.router, prefix="/players", tags=["players"])
api_router.include_router(clubs.router, prefix="/clubs", tags=["clubs"])
api_router.include_router(matches.router, prefix="/matches", tags=["matches"])
api_router.include_router(recruiter.router, prefix="/recruiter", tags=["recruiter"])
# Contact requests live under the recruiter, the player and their own path.
api_router.include_router(contacts.router, tags=["contacts"])
api_router.include_router(demo.router, prefix="/demo", tags=["demo"])
