"""Engine and sessions.

The schema is created at startup from the models (`init_db`): this is a proof
of concept whose data is a demo set, loaded again at will. A product would hand
the schema to migrations.
"""

from collections.abc import Iterator
from typing import Any

from sqlalchemy import create_engine
from sqlalchemy.engine import URL, make_url
from sqlalchemy.orm import Session, sessionmaker
from sqlmodel import SQLModel

from app.core.config import settings


def _engine_options(url: URL) -> dict[str, Any]:
    if url.get_backend_name() == "sqlite":
        # The analysis runs in a background thread, with a session of its own.
        return {"connect_args": {"check_same_thread": False, "timeout": 30}}
    return {"pool_size": 10, "max_overflow": 20, "pool_pre_ping": True}


_url = make_url(settings.sqlalchemy_database_url)
engine = create_engine(_url, echo=settings.debug, **_engine_options(_url))

SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def init_db() -> None:
    import app.models  # noqa: F401  (declares the tables)

    SQLModel.metadata.create_all(engine)


def drop_db() -> None:
    import app.models  # noqa: F401

    SQLModel.metadata.drop_all(engine)


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
