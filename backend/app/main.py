import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.router import api_router
from app.core.config import settings
from app.core.database import SessionLocal, init_db
from app.core.exceptions import (
    AppError,
    ConflictError,
    ExternalServiceError,
    InvalidRequestError,
    NotFoundError,
    PayloadTooLargeError,
    PaymentRequiredError,
    ServiceUnavailableError,
)
from app.demo import seed

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)

# HTTP status of each business error (core/exceptions.py).
ERROR_STATUS = {
    InvalidRequestError: 400,
    PaymentRequiredError: 402,
    NotFoundError: 404,
    ConflictError: 409,
    PayloadTooLargeError: 413,
    ExternalServiceError: 502,
    ServiceUnavailableError: 503,
}


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """The tables, then the demo data when the database is empty."""
    init_db()
    if settings.seed_on_start:
        db = SessionLocal()
        try:
            if seed.is_empty(db):
                seed.seed(db)
        finally:
            db.close()
    yield


app = FastAPI(
    title=settings.app_name,
    debug=settings.debug,
    lifespan=lifespan,
    docs_url="/docs" if settings.docs_enabled else None,
    redoc_url=None,
    openapi_url="/openapi.json" if settings.docs_enabled else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(AppError)
async def app_error_handler(_request: Request, exc: AppError) -> JSONResponse:
    status_code = next((code for cls, code in ERROR_STATUS.items() if isinstance(exc, cls)), 400)
    if status_code >= 500:
        logger.error("%s: %s", type(exc).__name__, exc.message)
    return JSONResponse({"detail": exc.message}, status_code=status_code)


@app.exception_handler(Exception)
async def unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
    """Anything unexpected: the traceback in the logs, a generic message out."""
    logger.error("Unhandled error on %s %s", request.method, request.url.path, exc_info=exc)
    return JSONResponse({"detail": "Internal server error"}, status_code=500)


app.include_router(api_router, prefix="/api")


@app.get("/")
def root() -> dict[str, str]:
    return {"message": f"{settings.app_name} API"}


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "healthy"}
