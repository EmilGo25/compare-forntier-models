"""HTTP client that proxies requests to the NestJS backend."""

from __future__ import annotations

import httpx
from app.config import get_settings


class BackendClient:
    """Thin async wrapper around the NestJS API."""

    def __init__(self) -> None:
        settings = get_settings()
        self._base = settings.backend_url.rstrip("/")
        self._admin_key = settings.admin_api_key

    def _client(self) -> httpx.AsyncClient:
        return httpx.AsyncClient(base_url=self._base, timeout=90.0)

    # ── prompts ────────────────────────────────────────────────────────────

    async def create_prompt(self, payload: dict) -> dict:
        async with self._client() as c:
            r = await c.post("/api/prompts", json=payload)
            r.raise_for_status()
            return r.json()

    async def get_prompt(self, prompt_id: str) -> dict:
        async with self._client() as c:
            r = await c.get(f"/api/prompts/{prompt_id}")
            r.raise_for_status()
            return r.json()

    async def get_prompt_status(self, prompt_id: str) -> dict:
        async with self._client() as c:
            r = await c.get(f"/api/prompts/{prompt_id}/status")
            r.raise_for_status()
            return r.json()

    async def get_prompts_by_session(self, session_id: str) -> list[dict]:
        async with self._client() as c:
            r = await c.get(f"/api/prompts/session/{session_id}")
            r.raise_for_status()
            return r.json()

    # ── blind responses ────────────────────────────────────────────────────

    async def get_blind_responses(self, prompt_id: str) -> dict:
        async with self._client() as c:
            r = await c.get(f"/api/responses/blind/{prompt_id}")
            r.raise_for_status()
            return r.json()

    # ── evaluations ────────────────────────────────────────────────────────

    async def create_evaluation(self, payload: dict) -> dict:
        async with self._client() as c:
            r = await c.post("/api/evaluations", json=payload)
            r.raise_for_status()
            return r.json()

    async def get_evaluation(self, blind_presentation_id: str) -> dict | None:
        async with self._client() as c:
            r = await c.get(f"/api/evaluations/{blind_presentation_id}")
            if r.status_code == 404:
                return None
            r.raise_for_status()
            return r.json()

    # ── models ─────────────────────────────────────────────────────────────

    async def get_models(self) -> list[dict]:
        async with self._client() as c:
            r = await c.get("/api/models/active")
            r.raise_for_status()
            return r.json()

    # ── admin stats ────────────────────────────────────────────────────────

    async def get_stats(self, params: dict | None = None) -> list[dict]:
        async with self._client() as c:
            r = await c.get(
                "/api/admin/stats",
                params=params,
                headers={"x-admin-key": self._admin_key},
            )
            r.raise_for_status()
            return r.json()

    async def get_category_stats(self, category: str | None = None) -> list[dict]:
        params = {"category": category} if category else None
        async with self._client() as c:
            r = await c.get(
                "/api/admin/stats/category",
                params=params,
                headers={"x-admin-key": self._admin_key},
            )
            r.raise_for_status()
            return r.json()

    async def get_recent_activity(self, limit: int = 20) -> list[dict]:
        async with self._client() as c:
            r = await c.get(
                "/api/admin/stats/recent",
                params={"limit": limit},
                headers={"x-admin-key": self._admin_key},
            )
            r.raise_for_status()
            return r.json()

    # ── smart router ───────────────────────────────────────────────────────

    async def route_prompt(self, payload: dict) -> dict:
        async with self._client() as c:
            r = await c.post("/api/router/complete", json=payload)
            r.raise_for_status()
            return r.json()

    async def get_routing_table(self) -> list[dict]:
        async with self._client() as c:
            r = await c.get("/api/router/routing-table")
            r.raise_for_status()
            return r.json()

    # ── health ─────────────────────────────────────────────────────────────

    async def health_check(self) -> bool:
        try:
            async with self._client() as c:
                r = await c.get("/api/models/active")
                return r.status_code == 200
        except Exception:
            return False


# Singleton
_client: BackendClient | None = None


def get_backend_client() -> BackendClient:
    global _client
    if _client is None:
        _client = BackendClient()
    return _client
