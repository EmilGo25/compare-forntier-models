"""Admin endpoints: stats, leaderboard, API key management."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from starlette.requests import Request

from app.middleware.auth import require_admin_key
from app.middleware.rate_limit import limiter
from app.models.schemas import (
    ApiKeyCreate,
    ApiKeyInfo,
    ApiKeyResponse,
    CategoryStatsRow,
    LeaderboardEntry,
    ModelStats,
)
from app.services.api_key_service import (
    create_api_key,
    list_api_keys,
    revoke_api_key,
)
from app.services.backend_client import get_backend_client

router = APIRouter(prefix="/v1/admin", tags=["Admin"])


# ── Stats ──────────────────────────────────────────────────────────────────────


@router.get(
    "/stats",
    response_model=list[ModelStats],
    summary="Model performance stats",
    description="Aggregate metrics for each model: score, win rate, latency, failures.",
)
@limiter.limit("30/minute")
async def get_stats(
    request: Request,
    category: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None, alias="dateFrom"),
    date_to: Optional[str] = Query(None, alias="dateTo"),
    _key: str = Depends(require_admin_key),
):
    client = get_backend_client()
    params: dict = {}
    if category:
        params["category"] = category
    if date_from:
        params["dateFrom"] = date_from
    if date_to:
        params["dateTo"] = date_to

    try:
        data = await client.get_stats(params or None)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    return [
        ModelStats(
            model_id=d["modelId"],
            model_name=d["modelName"],
            provider=d.get("provider", "unknown"),
            avg_score=d["avgScore"],
            win_rate=d["winRate"],
            total_runs=d["totalRuns"],
            avg_latency_ms=d["avgLatencyMs"],
            failure_rate=d["failureRate"],
        )
        for d in data
    ]


@router.get(
    "/stats/category",
    response_model=list[CategoryStatsRow],
    summary="Stats by category",
)
@limiter.limit("30/minute")
async def get_category_stats(
    request: Request,
    category: Optional[str] = Query(None),
    _key: str = Depends(require_admin_key),
):
    client = get_backend_client()
    try:
        data = await client.get_category_stats(category)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    return [
        CategoryStatsRow(
            category=d["category"],
            model_id=d["modelId"],
            model_name=d["modelName"],
            avg_score=d["avgScore"],
            win_rate=d["winRate"],
            count=d["count"],
        )
        for d in data
    ]


@router.get(
    "/leaderboard",
    response_model=list[LeaderboardEntry],
    summary="Model leaderboard",
    description="Ranked list of models by win rate.",
)
@limiter.limit("30/minute")
async def get_leaderboard(
    request: Request,
    _key: str = Depends(require_admin_key),
):
    client = get_backend_client()
    try:
        data = await client.get_stats()
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    sorted_models = sorted(data, key=lambda d: d["winRate"], reverse=True)
    return [
        LeaderboardEntry(
            rank=i + 1,
            model_name=d["modelName"],
            win_rate=d["winRate"],
            avg_score=d["avgScore"],
            total_runs=d["totalRuns"],
        )
        for i, d in enumerate(sorted_models)
    ]


# ── API Key management ─────────────────────────────────────────────────────────


@router.post(
    "/keys",
    response_model=ApiKeyResponse,
    summary="Create API key",
    description="Generate a new API key for external consumers. The raw key is only shown once.",
)
async def create_key(
    body: ApiKeyCreate,
    _key: str = Depends(require_admin_key),
):
    record, raw_key = create_api_key(body.name, body.rate_limit_per_minute)
    return ApiKeyResponse(
        id=record.id,
        name=record.name,
        key=raw_key,
        rate_limit_per_minute=record.rate_limit_per_minute,
        created_at=record.created_at,
    )


@router.get(
    "/keys",
    response_model=list[ApiKeyInfo],
    summary="List API keys",
)
async def list_keys(_key: str = Depends(require_admin_key)):
    records = list_api_keys()
    return [
        ApiKeyInfo(
            id=r.id,
            name=r.name,
            key_prefix=r.key_prefix,
            rate_limit_per_minute=r.rate_limit_per_minute,
            request_count=r.request_count,
            created_at=r.created_at,
        )
        for r in records
    ]


@router.delete(
    "/keys/{key_id}",
    summary="Revoke API key",
)
async def revoke_key(key_id: str, _key: str = Depends(require_admin_key)):
    if not revoke_api_key(key_id):
        raise HTTPException(status_code=404, detail="Key not found.")
    return {"status": "revoked"}
