"""Rate limiting via slowapi, keyed by API key."""

from slowapi import Limiter
from slowapi.util import get_remote_address
from starlette.requests import Request

from app.config import get_settings


def _key_func(request: Request) -> str:
    """Rate-limit by API key if present, otherwise by IP."""
    api_key = request.headers.get("X-API-Key")
    if api_key:
        return api_key[:16]  # use prefix to avoid storing full key in memory
    return get_remote_address(request)


settings = get_settings()
limiter = Limiter(
    key_func=_key_func,
    default_limits=[f"{settings.rate_limit_per_minute}/minute"],
)
