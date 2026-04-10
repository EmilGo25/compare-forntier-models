"""API key CRUD and validation."""

from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timezone

from sqlalchemy.orm import Session as DbSession

from app.models.database import ApiKey, get_session_factory
from app.config import get_settings


def _hash_key(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()


def _generate_key() -> str:
    return f"bb_k_{secrets.token_urlsafe(32)}"


def create_api_key(name: str, rate_limit: int | None = None) -> tuple[ApiKey, str]:
    """Create a new API key. Returns (db record, raw key string)."""
    settings = get_settings()
    raw_key = _generate_key()
    factory = get_session_factory()

    with factory() as session:
        record = ApiKey(
            name=name,
            key_hash=_hash_key(raw_key),
            key_prefix=raw_key[:12],
            rate_limit_per_minute=rate_limit or settings.rate_limit_per_minute,
        )
        session.add(record)
        session.commit()
        session.refresh(record)
        # Detach so we can use outside session
        result = ApiKey(
            id=record.id,
            name=record.name,
            key_hash=record.key_hash,
            key_prefix=record.key_prefix,
            rate_limit_per_minute=record.rate_limit_per_minute,
            is_active=record.is_active,
            request_count=record.request_count,
            created_at=record.created_at,
        )
    return result, raw_key


def validate_api_key(raw_key: str) -> ApiKey | None:
    """Validate a key and increment its usage counter. Returns None if invalid."""
    key_hash = _hash_key(raw_key)
    factory = get_session_factory()

    with factory() as session:
        record = (
            session.query(ApiKey)
            .filter(ApiKey.key_hash == key_hash, ApiKey.is_active == True)
            .first()
        )
        if record is None:
            return None
        record.request_count += 1
        session.commit()
        session.refresh(record)
        # Return a detached copy
        return ApiKey(
            id=record.id,
            name=record.name,
            key_hash=record.key_hash,
            key_prefix=record.key_prefix,
            rate_limit_per_minute=record.rate_limit_per_minute,
            is_active=record.is_active,
            request_count=record.request_count,
            created_at=record.created_at,
        )


def list_api_keys() -> list[ApiKey]:
    factory = get_session_factory()
    with factory() as session:
        records = session.query(ApiKey).filter(ApiKey.is_active == True).all()
        return [
            ApiKey(
                id=r.id,
                name=r.name,
                key_hash=r.key_hash,
                key_prefix=r.key_prefix,
                rate_limit_per_minute=r.rate_limit_per_minute,
                is_active=r.is_active,
                request_count=r.request_count,
                created_at=r.created_at,
            )
            for r in records
        ]


def revoke_api_key(key_id: str) -> bool:
    factory = get_session_factory()
    with factory() as session:
        record = session.query(ApiKey).filter(ApiKey.id == key_id).first()
        if record is None:
            return False
        record.is_active = False
        session.commit()
        return True
