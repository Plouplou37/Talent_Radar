"""Engine and sessions.

The schema is created at startup from the models (`init_db`): this is a proof
of concept whose data is a demo set, loaded again at will. A product would hand
the schema to migrations.
"""

import logging
from collections.abc import Iterator
from typing import Any

from sqlalchemy import create_engine, inspect
from sqlalchemy.engine import URL, make_url
from sqlalchemy.orm import Session, sessionmaker
from sqlmodel import SQLModel

from app.core.config import settings

logger = logging.getLogger(__name__)


def _engine_options(url: URL) -> dict[str, Any]:
    if url.get_backend_name() == "sqlite":
        # The analysis runs in a background thread, with a session of its own.
        return {"connect_args": {"check_same_thread": False, "timeout": 30}}
    return {"pool_size": 10, "max_overflow": 20, "pool_pre_ping": True}


_url = make_url(settings.sqlalchemy_database_url)
engine = create_engine(_url, echo=settings.debug, **_engine_options(_url))

SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def init_db() -> None:
    """The tables. A database made by an earlier version (a column missing) is
    dropped and made again: it only ever holds the demo data, which the
    application loads again when it finds the database empty."""
    import app.models  # noqa: F401  (declares the tables)

    existing = inspect(engine)
    for table in SQLModel.metadata.sorted_tables:
        if not existing.has_table(table.name):
            continue
        columns = {column["name"] for column in existing.get_columns(table.name)}
        if not {column.name for column in table.columns} <= columns:
            logger.warning(
                "The schema has changed (%s): the demo database is made again", table.name
            )
            SQLModel.metadata.drop_all(engine)
            break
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
