"""SQLAlchemy models for api-gateway-specific tables (API keys, usage tracking)."""

from datetime import datetime, timezone
import uuid

from sqlalchemy import (
    Column,
    String,
    Integer,
    DateTime,
    Boolean,
    create_engine,
)
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import get_settings


class Base(DeclarativeBase):
    pass


class ApiKey(Base):
    __tablename__ = "api_keys"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String, nullable=False)
    key_hash = Column(String, nullable=False, unique=True, index=True)
    key_prefix = Column(String(12), nullable=False)
    rate_limit_per_minute = Column(Integer, nullable=False, default=60)
    is_active = Column(Boolean, default=True, nullable=False)
    request_count = Column(Integer, default=0, nullable=False)
    created_at = Column(
        DateTime, default=lambda: datetime.now(timezone.utc), nullable=False
    )


def get_engine():
    return create_engine(get_settings().database_url)


def get_session_factory():
    return sessionmaker(bind=get_engine())


def init_db():
    """Create api-gateway-specific tables (does not touch Prisma-managed tables)."""
    engine = get_engine()
    Base.metadata.create_all(engine)
