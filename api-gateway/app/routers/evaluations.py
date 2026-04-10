"""Evaluation submission endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from starlette.requests import Request

from app.middleware.auth import require_api_key
from app.middleware.rate_limit import limiter
from app.models.schemas import (
    EvaluationCreate,
    EvaluationResponse,
    ResponseScoreOutput,
)
from app.services.backend_client import get_backend_client

router = APIRouter(prefix="/v1/evaluations", tags=["Evaluations"])


@router.post(
    "",
    response_model=EvaluationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit an evaluation",
    description=(
        "Submit your blind evaluation. The `best_response_label` is required "
        "(the primary ranking signal). Optional `scores` provide per-response "
        "numeric ratings (1-10)."
    ),
)
@limiter.limit("30/minute")
async def create_evaluation(
    body: EvaluationCreate,
    request: Request,
    _key: str = Depends(require_api_key),
):
    client = get_backend_client()

    payload: dict = {
        "blindPresentationId": body.blind_presentation_id,
        "bestResponseLabel": body.best_response_label,
    }
    if body.scores:
        payload["scores"] = [
            {"responseLabel": s.response_label, "score": s.score}
            for s in body.scores
        ]

    try:
        data = await client.create_evaluation(payload)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Backend error: {exc}")

    return EvaluationResponse(
        id=data["id"],
        blind_presentation_id=data["blindPresentationId"],
        best_response_label=data["bestResponseLabel"],
        scores=[
            ResponseScoreOutput(
                response_label=s["responseLabel"],
                score=s["score"],
            )
            for s in data.get("scores", [])
        ],
        created_at=data["createdAt"],
    )


@router.get(
    "/{blind_presentation_id}",
    response_model=EvaluationResponse | None,
    summary="Get evaluation by presentation",
    description="Retrieve a previously submitted evaluation.",
)
@limiter.limit("60/minute")
async def get_evaluation(
    blind_presentation_id: str,
    request: Request,
    _key: str = Depends(require_api_key),
):
    client = get_backend_client()

    try:
        data = await client.get_evaluation(blind_presentation_id)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Backend error: {exc}")

    if data is None:
        raise HTTPException(status_code=404, detail="Evaluation not found.")

    return EvaluationResponse(
        id=data["id"],
        blind_presentation_id=data["blindPresentationId"],
        best_response_label=data["bestResponseLabel"],
        scores=[
            ResponseScoreOutput(
                response_label=s["responseLabel"],
                score=s["score"],
            )
            for s in data.get("scores", [])
        ],
        created_at=data["createdAt"],
    )
