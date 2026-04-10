"""Smoke tests for the FastAPI gateway.

Run with: pytest tests/ -v
Requires the NestJS backend to be running for integration tests.
"""

import os

import pytest
from fastapi.testclient import TestClient

# Point at a test database if needed
os.environ.setdefault(
    "DATABASE_URL",
    "postgresql://blindbench:blindbench_dev@localhost:5432/blindbench",
)
os.environ.setdefault("BACKEND_URL", "http://localhost:3001")
os.environ.setdefault("ADMIN_API_KEY", "admin-dev-key")

from app.main import app
from app.services.api_key_service import create_api_key
from app.models.database import init_db

client = TestClient(app)


@pytest.fixture(scope="session", autouse=True)
def setup_db():
    init_db()


@pytest.fixture(scope="session")
def api_key():
    _, raw_key = create_api_key("test-key")
    return raw_key


class TestHealth:
    def test_health_no_auth(self):
        r = client.get("/health")
        assert r.status_code == 200
        data = r.json()
        assert data["version"] == "1.0.0"
        assert "status" in data

    def test_root_redirect(self):
        r = client.get("/")
        assert r.status_code == 200
        assert "BlindBench" in r.json()["service"]


class TestAuth:
    def test_missing_key_returns_401(self):
        r = client.post("/v1/prompts", json={"content": "hello"})
        assert r.status_code == 401

    def test_invalid_key_returns_403(self):
        r = client.post(
            "/v1/prompts",
            json={"content": "hello"},
            headers={"X-API-Key": "invalid-key"},
        )
        assert r.status_code == 403


class TestDocs:
    def test_openapi_schema(self):
        r = client.get("/openapi.json")
        assert r.status_code == 200
        schema = r.json()
        assert "BlindBench" in schema["info"]["title"]
        # Verify key endpoints exist
        paths = schema["paths"]
        assert "/v1/prompts" in paths
        assert "/v1/prompts/{prompt_id}/status" in paths
        assert "/v1/prompts/{prompt_id}/responses" in paths
        assert "/v1/evaluations" in paths
        assert "/v1/admin/leaderboard" in paths

    def test_swagger_ui(self):
        r = client.get("/docs")
        assert r.status_code == 200

    def test_redoc(self):
        r = client.get("/redoc")
        assert r.status_code == 200


class TestAdminKeys:
    def test_create_and_list_keys(self):
        admin_key = os.environ["ADMIN_API_KEY"]
        # Create
        r = client.post(
            "/v1/admin/keys",
            json={"name": "test-integration"},
            headers={"X-API-Key": admin_key},
        )
        assert r.status_code == 200
        data = r.json()
        assert data["name"] == "test-integration"
        assert data["key"].startswith("bb_k_")

        # List
        r = client.get(
            "/v1/admin/keys",
            headers={"X-API-Key": admin_key},
        )
        assert r.status_code == 200
        keys = r.json()
        assert any(k["name"] == "test-integration" for k in keys)
