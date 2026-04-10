"""Pydantic models for the external API. These define the public contract."""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field


# ── Enums ──────────────────────────────────────────────────────────────────────


class PromptCategory(str, Enum):
    coding = "coding"
    informative_questions = "informative_questions"
    reasoning = "reasoning"
    image_analysis = "image_analysis"
    other = "other"


class RunStatus(str, Enum):
    pending = "pending"
    running = "running"
    completed = "completed"
    failed = "failed"


# ── Request models ─────────────────────────────────────────────────────────────


class PromptCreate(BaseModel):
    """Submit a new prompt for blind comparison across LLMs."""

    content: str = Field(
        ...,
        min_length=1,
        max_length=32_000,
        description="The prompt text to send to all active models.",
        examples=["Write a Python function that reverses a linked list."],
    )
    category: Optional[PromptCategory] = Field(
        default=None,
        description="Optional category. Auto-detected if omitted.",
    )
    tags: Optional[list[str]] = Field(
        default=None,
        description="Optional tags for organizing prompts.",
        examples=[["python", "algorithms"]],
    )
    session_id: Optional[str] = Field(
        default=None,
        description="Reuse an existing session. A new one is created if omitted.",
    )
    webhook_url: Optional[str] = Field(
        default=None,
        description=(
            "URL to POST a callback when all model responses are ready. "
            "The payload matches the PromptStatus schema."
        ),
    )

    model_config = {"json_schema_extra": {"examples": [
        {
            "content": "Explain quantum entanglement in simple terms.",
            "category": "informative_questions",
            "tags": ["physics", "science"],
        }
    ]}}


class BatchPromptCreate(BaseModel):
    """Submit multiple prompts in one request."""

    prompts: list[PromptCreate] = Field(
        ...,
        min_length=1,
        max_length=20,
        description="List of prompts to submit (max 20 per batch).",
    )


class EvaluationCreate(BaseModel):
    """Submit a blind evaluation for a set of responses."""

    blind_presentation_id: str = Field(
        ..., description="ID of the blind presentation being evaluated."
    )
    best_response_label: str = Field(
        ...,
        description='Label of the best response (e.g. "Response A").',
        examples=["Response A"],
    )
    scores: Optional[list[ResponseScoreInput]] = Field(
        default=None,
        description="Optional per-response scores (1-10).",
    )


class ResponseScoreInput(BaseModel):
    response_label: str = Field(
        ..., description='Anonymous label, e.g. "Response B".'
    )
    score: int = Field(..., ge=1, le=10, description="Score from 1 to 10.")


# Fix forward reference
EvaluationCreate.model_rebuild()


# ── Response models ────────────────────────────────────────────────────────────


class PromptResponse(BaseModel):
    """Returned after submitting a prompt."""

    id: str
    session_id: str
    content: str
    category: str
    tags: list[str]
    created_at: datetime
    status_url: str = Field(
        description="Poll this URL to check if responses are ready."
    )
    responses_url: str = Field(
        description="Fetch blind responses from this URL once ready."
    )


class PromptStatus(BaseModel):
    """Current processing status of a prompt."""

    prompt_id: str
    total: int = Field(description="Total number of model runs queued.")
    completed: int = Field(description="Number of runs finished (success or fail).")
    ready: bool = Field(description="True when all runs are done and responses are viewable.")
    blind_presentation_id: Optional[str] = None


class BlindResponseItem(BaseModel):
    """A single anonymous response."""

    label: str = Field(description='Anonymous label, e.g. "Response A".')
    content: str = Field(description="The model-generated text.")
    latency_ms: int = Field(description="Time the model took to respond, in ms.")
    token_count: Optional[int] = Field(
        default=None, description="Total tokens used, if available."
    )


class BlindResponsesEnvelope(BaseModel):
    """All blind responses for a prompt."""

    blind_presentation_id: str
    prompt_id: str
    responses: list[BlindResponseItem]
    evaluate_url: str = Field(
        description="POST your evaluation to this URL."
    )


class EvaluationResponse(BaseModel):
    id: str
    blind_presentation_id: str
    best_response_label: str
    scores: list[ResponseScoreOutput]
    created_at: datetime


class ResponseScoreOutput(BaseModel):
    response_label: str
    score: int


EvaluationResponse.model_rebuild()


class BatchPromptResponse(BaseModel):
    prompts: list[PromptResponse]


# ── Admin / stats ──────────────────────────────────────────────────────────────


class ModelStats(BaseModel):
    model_id: str
    model_name: str
    provider: str
    avg_score: float
    win_rate: float
    total_runs: int
    avg_latency_ms: int
    failure_rate: float


class CategoryStatsRow(BaseModel):
    category: str
    model_id: str
    model_name: str
    avg_score: float
    win_rate: float
    count: int


class LeaderboardEntry(BaseModel):
    rank: int
    model_name: str
    win_rate: float
    avg_score: float
    total_runs: int


class HealthResponse(BaseModel):
    status: str
    version: str
    backend_reachable: bool


# ── Smart Router ───────────────────────────────────────────────────────────────


class RouterPromptCreate(BaseModel):
    """Submit a prompt through the smart router."""

    content: str = Field(
        ...,
        min_length=1,
        max_length=32_000,
        description="The prompt text. The router classifies it and picks the best model.",
        examples=["Write a Python function that reverses a linked list."],
    )
    category: Optional[str] = Field(
        default=None,
        description="Override auto-detection with a specific category.",
    )


class RoutingTableEntrySchema(BaseModel):
    category: str
    model_id: str
    model_name: str
    win_rate: float
    avg_score: float
    sample_size: int


class RoutingDecisionSchema(BaseModel):
    category: str
    tags: list[str]
    selected_model_id: str
    selected_model_name: str
    reason: str
    confidence: float = Field(description="0.0 (cold start) to 1.0 (high confidence)")
    routing_table: list[RoutingTableEntrySchema]


class RouterResponseContent(BaseModel):
    content: str
    latency_ms: int
    token_usage: Optional[dict] = None


class RouterResponse(BaseModel):
    """Response from the smart router, including routing decision and model output."""

    routing: RoutingDecisionSchema
    response: RouterResponseContent
    prompt_id: str


# ── API Key management ─────────────────────────────────────────────────────────


class ApiKeyCreate(BaseModel):
    name: str = Field(..., description="A human-readable label for this key.")
    rate_limit_per_minute: Optional[int] = Field(
        default=None,
        description="Custom rate limit. Uses server default if omitted.",
    )


class ApiKeyResponse(BaseModel):
    id: str
    name: str
    key: str = Field(description="The API key. Only shown once on creation.")
    rate_limit_per_minute: int
    created_at: datetime


class ApiKeyInfo(BaseModel):
    id: str
    name: str
    key_prefix: str = Field(description='First 8 chars of the key, e.g. "bb_k_12a…"')
    rate_limit_per_minute: int
    request_count: int
    created_at: datetime
