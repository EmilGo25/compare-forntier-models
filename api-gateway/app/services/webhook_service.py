"""Fire-and-forget webhook delivery when prompt responses are ready."""

from __future__ import annotations

import asyncio
import logging

import httpx

from app.services.backend_client import get_backend_client

logger = logging.getLogger(__name__)

# In-memory registry of pending webhooks: prompt_id -> webhook_url
_pending: dict[str, str] = {}


def register_webhook(prompt_id: str, webhook_url: str) -> None:
    _pending[prompt_id] = webhook_url


async def poll_and_deliver(prompt_id: str) -> None:
    """Background task: poll prompt status and POST to webhook when ready."""
    webhook_url = _pending.get(prompt_id)
    if not webhook_url:
        return

    client = get_backend_client()
    max_attempts = 120  # ~4 minutes at 2s interval
    for _ in range(max_attempts):
        try:
            status = await client.get_prompt_status(prompt_id)
            if status.get("ready"):
                # Deliver webhook
                async with httpx.AsyncClient(timeout=10.0) as http:
                    await http.post(webhook_url, json=status)
                logger.info(
                    "Webhook delivered for prompt %s to %s",
                    prompt_id,
                    webhook_url,
                )
                _pending.pop(prompt_id, None)
                return
        except Exception as exc:
            logger.warning("Webhook poll error for %s: %s", prompt_id, exc)

        await asyncio.sleep(2)

    logger.warning("Webhook timed out for prompt %s", prompt_id)
    _pending.pop(prompt_id, None)
