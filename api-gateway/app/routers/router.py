"""Smart Router endpoints — classify prompt, route to best model."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from starlette.requests import Request

from app.middleware.auth import require_api_key
from app.middleware.rate_limit import limiter
from app.models.schemas import (
    RouterPromptCreate,
    RouterResponse,
    RouterResponseContent,
    RoutingDecisionSchema,
    RoutingTableEntrySchema,
)
from app.services.backend_client import get_backend_client

router = APIRouter(prefix="/v1/router", tags=["Smart Router"])


@router.post(
    "/complete",
    response_model=RouterResponse,
    summary="Route prompt to best model",
    description=(
        "The smart router classifies your prompt by category, looks up "
        "which model performs best for that category (based on arena win rates), "
        "and returns a single optimized response. Faster than arena mode — "
        "no waiting for multiple models."
    ),
)
@limiter.limit("30/minute")
async def route_and_complete(
    body: RouterPromptCreate,
    request: Request,
    _key: str = Depends(require_api_key),
):
    client = get_backend_client()
    payload: dict = {"content": body.content}
    if body.category:
        payload["category"] = body.category

    try:
        data = await client.route_prompt(payload)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Backend error: {exc}")

    routing_data = data["routing"]
    response_data = data["response"]

    return RouterResponse(
        routing=RoutingDecisionSchema(
            category=routing_data["category"].lower()
            if isinstance(routing_data["category"], str)
            else routing_data["category"],
            tags=routing_data.get("tags", []),
            selected_model_id=routing_data["selectedModelId"],
            selected_model_name=routing_data["selectedModelName"],
            reason=routing_data["reason"],
            confidence=routing_data["confidence"],
            routing_table=[
                RoutingTableEntrySchema(
                    category=entry["category"],
                    model_id=entry["modelId"],
                    model_name=entry["modelName"],
                    win_rate=entry["winRate"],
                    avg_score=entry["avgScore"],
                    sample_size=entry["sampleSize"],
                )
                for entry in routing_data.get("routingTable", [])
            ],
        ),
        response=RouterResponseContent(
            content=response_data["content"],
            latency_ms=response_data["latencyMs"],
            token_usage=response_data.get("tokenUsage"),
        ),
        prompt_id=data["promptId"],
    )


@router.get(
    "/routing-table",
    response_model=list[RoutingTableEntrySchema],
    summary="View the routing table",
    description=(
        "Shows which model is ranked highest for each prompt category, "
        "based on arena evaluation data. This is what the smart router "
        "uses to make routing decisions."
    ),
)
@limiter.limit("30/minute")
async def get_routing_table(
    request: Request,
    _key: str = Depends(require_api_key),
):
    client = get_backend_client()
    try:
        data = await client.get_routing_table()
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Backend error: {exc}")

    return [
        RoutingTableEntrySchema(
            category=entry["category"],
            model_id=entry["modelId"],
            model_name=entry["modelName"],
            win_rate=entry["winRate"],
            avg_score=entry["avgScore"],
            sample_size=entry["sampleSize"],
        )
        for entry in data
    ]
