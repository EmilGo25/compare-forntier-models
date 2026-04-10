"""BlindBench External API Gateway — FastAPI entry point."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.config import get_settings
from app.middleware.rate_limit import limiter
from app.models.database import init_db
from app.routers import admin, evaluations, health, prompts, responses, router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: create api-gateway-specific tables
    init_db()
    yield


app = FastAPI(
    title="BlindBench API",
    description=(
        "External API for BlindBench — the blind LLM comparison platform.\n\n"
        "## Two Systems\n\n"
        "**Smart Router** — `POST /v1/router/complete`\n"
        "Classifies your prompt and routes to the best model for that category. "
        "Single fast response.\n\n"
        "**Arena Mode** — `POST /v1/prompts` + poll + evaluate\n"
        "Blind head-to-head comparison. Your evaluations train the router.\n\n"
        "All endpoints (except `/health`) require an `X-API-Key` header."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# ── Middleware ──────────────────────────────────────────────────────────────────

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# ── Routers ────────────────────────────────────────────────────────────────────

app.include_router(health.router)
app.include_router(prompts.router)
app.include_router(responses.router)
app.include_router(evaluations.router)
app.include_router(router.router)
app.include_router(admin.router)


@app.get("/", include_in_schema=False)
async def root():
    return {
        "service": "BlindBench API Gateway",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/health",
    }
