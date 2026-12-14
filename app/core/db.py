"""SQLite through SQLModel. Tests point FINSHELD_DB_URL at an in-memory database."""

from __future__ import annotations

from collections.abc import Iterator

from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from .config import settings

_memory = settings.db_url in ("sqlite://", "sqlite:///:memory:")
engine = create_engine(
    settings.db_url,
    connect_args={"check_same_thread": False} if settings.db_url.startswith("sqlite") else {},
    poolclass=StaticPool if _memory else None,
)


def init_db() -> None:
    from app.models import tables  # noqa: F401  (registers the tables)

    SQLModel.metadata.create_all(engine)


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session
