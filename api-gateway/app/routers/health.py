"""Health check endpoint (no auth required)."""

from fastapi import APIRouter

from app.models.schemas import HealthResponse
from app.services.backend_client import get_backend_client

router = APIRouter(tags=["Health"])


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Health check",
    description="Check API gateway and backend connectivity.",
)
async def health():
    client = get_backend_client()
    backend_ok = await client.health_check()
    return HealthResponse(
        status="ok" if backend_ok else "degraded",
        version="1.0.0",
        backend_reachable=backend_ok,
    )
