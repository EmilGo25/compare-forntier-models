"""Blind response retrieval endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from starlette.requests import Request

from app.middleware.auth import require_api_key
from app.middleware.rate_limit import limiter
from app.models.schemas import BlindResponseItem, BlindResponsesEnvelope
from app.services.backend_client import get_backend_client

router = APIRouter(prefix="/v1/prompts", tags=["Responses"])


@router.get(
    "/{prompt_id}/responses",
    response_model=BlindResponsesEnvelope,
    summary="Get blind responses",
    description=(
        "Retrieve anonymous responses for a prompt. "
        "Only available after `status.ready` is `true`. "
        "Model identities are never exposed through this endpoint."
    ),
)
@limiter.limit("60/minute")
async def get_blind_responses(
    prompt_id: str,
    request: Request,
    _key: str = Depends(require_api_key),
):
    client = get_backend_client()

    # Check readiness first
    try:
        status = await client.get_prompt_status(prompt_id)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Backend error: {exc}")

    if status is None:
        raise HTTPException(status_code=404, detail="Prompt not found.")

    if not status.get("ready"):
        raise HTTPException(
            status_code=409,
            detail={
                "message": "Responses are not ready yet.",
                "completed": status["completed"],
                "total": status["total"],
            },
        )

    try:
        data = await client.get_blind_responses(prompt_id)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Backend error: {exc}")

    base_url = str(request.base_url).rstrip("/")
    return BlindResponsesEnvelope(
        blind_presentation_id=data["blindPresentationId"],
        prompt_id=prompt_id,
        responses=[
            BlindResponseItem(
                label=r["label"],
                content=r["content"],
                latency_ms=r["latencyMs"],
                token_count=r.get("tokenCount"),
            )
            for r in data["responses"]
        ],
        evaluate_url=f"{base_url}/v1/evaluations",
    )
