"""Prompt submission and status endpoints."""

from __future__ import annotations

import asyncio

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from starlette.requests import Request

from app.middleware.auth import require_api_key
from app.middleware.rate_limit import limiter
from app.models.schemas import (
    BatchPromptCreate,
    BatchPromptResponse,
    PromptCreate,
    PromptResponse,
    PromptStatus,
)
from app.services.backend_client import get_backend_client
from app.services.webhook_service import poll_and_deliver, register_webhook

router = APIRouter(prefix="/v1/prompts", tags=["Prompts"])


def _build_prompt_response(data: dict, base_url: str) -> PromptResponse:
    prompt_id = data["id"]
    return PromptResponse(
        id=prompt_id,
        session_id=data.get("sessionId", data.get("session_id", "")),
        content=data["content"],
        category=data.get("category", "OTHER").lower(),
        tags=data.get("tags", []),
        created_at=data.get("createdAt", data.get("created_at", "")),
        status_url=f"{base_url}/v1/prompts/{prompt_id}/status",
        responses_url=f"{base_url}/v1/prompts/{prompt_id}/responses",
    )


@router.post(
    "",
    response_model=PromptResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Submit a prompt",
    description=(
        "Sends a prompt to all active LLMs for blind comparison. "
        "Returns immediately with a prompt ID. Poll the `status_url` "
        "or provide a `webhook_url` to know when responses are ready."
    ),
)
@limiter.limit("30/minute")
async def create_prompt(
    body: PromptCreate,
    request: Request,
    background_tasks: BackgroundTasks,
    _key: str = Depends(require_api_key),
):
    client = get_backend_client()
    payload = {
        "content": body.content,
    }
    if body.category:
        payload["category"] = body.category.value
    if body.tags:
        payload["tags"] = body.tags
    if body.session_id:
        payload["sessionId"] = body.session_id

    try:
        data = await client.create_prompt(payload)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Backend error: {exc}")

    base_url = str(request.base_url).rstrip("/")
    result = _build_prompt_response(data, base_url)

    # Register webhook if provided
    if body.webhook_url:
        register_webhook(data["id"], body.webhook_url)
        background_tasks.add_task(poll_and_deliver, data["id"])

    return result


@router.post(
    "/batch",
    response_model=BatchPromptResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Submit multiple prompts",
    description="Submit up to 20 prompts in a single request.",
)
@limiter.limit("10/minute")
async def create_batch(
    body: BatchPromptCreate,
    request: Request,
    background_tasks: BackgroundTasks,
    _key: str = Depends(require_api_key),
):
    client = get_backend_client()
    base_url = str(request.base_url).rstrip("/")
    results = []

    # Fan out (sequentially to avoid overwhelming backend; could parallelize)
    for prompt_req in body.prompts:
        payload: dict = {"content": prompt_req.content}
        if prompt_req.category:
            payload["category"] = prompt_req.category.value
        if prompt_req.tags:
            payload["tags"] = prompt_req.tags
        if prompt_req.session_id:
            payload["sessionId"] = prompt_req.session_id

        try:
            data = await client.create_prompt(payload)
        except Exception as exc:
            raise HTTPException(
                status_code=502,
                detail=f"Backend error on prompt '{prompt_req.content[:40]}…': {exc}",
            )

        results.append(_build_prompt_response(data, base_url))

        if prompt_req.webhook_url:
            register_webhook(data["id"], prompt_req.webhook_url)
            background_tasks.add_task(poll_and_deliver, data["id"])

    return BatchPromptResponse(prompts=results)


@router.get(
    "/{prompt_id}/status",
    response_model=PromptStatus,
    summary="Check prompt status",
    description="Poll this endpoint to check whether all model runs have completed.",
)
@limiter.limit("120/minute")
async def get_status(
    prompt_id: str,
    request: Request,
    _key: str = Depends(require_api_key),
):
    client = get_backend_client()
    try:
        data = await client.get_prompt_status(prompt_id)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Backend error: {exc}")

    if data is None:
        raise HTTPException(status_code=404, detail="Prompt not found.")

    return PromptStatus(
        prompt_id=data["promptId"],
        total=data["total"],
        completed=data["completed"],
        ready=data["ready"],
        blind_presentation_id=data.get("blindPresentationId"),
    )
