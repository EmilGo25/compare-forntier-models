# BlindBench Architecture

## System Overview

BlindBench is a blind LLM comparison platform. Users submit prompts, the system fans out requests to multiple LLM providers in parallel, then presents responses anonymously for human evaluation.

```
                              ┌──────────────────┐
                              │  External Clients │
                              │  (any project)    │
                              └────────┬─────────┘
                                       │ HTTP + API Key
                              ┌────────▼─────────┐
                              │   API Gateway     │
                              │   (FastAPI)        │
                              │   :8000            │
                              └────────┬─────────┘
                                       │
┌─────────────┐     ┌─────────────────┐│    ┌──────────────┐
│   Frontend   │────▶│   Backend API    │────▶│  PostgreSQL  │
│  (Next.js)   │◀────│   (NestJS)       │◀────│              │
│   :3000      │     │   :3001          │     └──────────────┘
└─────────────┘     └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │   Redis/BullMQ   │
                    │   Job Queue      │
                    └────────┬────────┘
                             │
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
        ┌──────────┐  ┌──────────┐  ┌──────────┐
        │  Model A  │  │  Model B  │  │  Model C  │
        │ Provider  │  │ Provider  │  │ Provider  │
        └──────────┘  └──────────┘  └──────────┘
```

## Core Design Decisions

### 1. Blind Presentation

The central product requirement is that users evaluate responses without knowing which model produced them. This is enforced at multiple levels:

- **Backend**: The `BlindPresentation` entity stores a mapping (`{"Response A": "model-run-id-xyz", ...}`) that is never sent to the frontend API
- **API layer**: The `/api/responses/blind/:promptId` endpoint returns only labels and content — no model IDs, no provider names
- **Frontend**: Components receive `BlindResponse` objects with no model identity fields
- **Admin only**: The mapping is resolvable only through admin endpoints

### 2. Async Fan-Out with BullMQ

When a prompt is submitted:

1. The API creates the `Prompt` record synchronously
2. A `fan-out` job is enqueued to BullMQ
3. The job processor:
   - Fetches all active models
   - Creates `ModelRun` records (status: PENDING)
   - Calls each provider adapter in parallel via `Promise.allSettled`
   - Updates each `ModelRun` with results (status, latency, tokens, errors)
   - Creates `Response` records for successful runs
   - Creates the `BlindPresentation` with randomized label mapping

This approach:
- Keeps the submission API fast (responds immediately)
- Handles provider timeouts/failures gracefully per-model
- Allows retry logic at the job level
- Scales horizontally with BullMQ workers

### 3. Provider Adapter Pattern

All LLM providers implement a shared `ModelProvider` interface:

```typescript
interface ModelProvider {
  readonly providerName: string;
  generateResponse(prompt: string, modelName: string): Promise<ModelProviderResponse>;
  isAvailable(): boolean;
}
```

The `ProviderRegistry` service manages adapter lookup. To add a new provider:
1. Implement `ModelProvider`
2. Register in `ProviderRegistry`
3. Add model records to the database

Mock adapters are included so the full flow works without any API keys.

### 4. Prompt Categorization

Categorization uses a hybrid approach:

- **Heuristic layer** (implemented): Pattern matching on prompt content to detect code, questions, reasoning tasks, image references
- **LLM fallback** (scaffolded): When heuristics are uncertain, a fast model call can classify the prompt
- **Manual override**: Users can optionally specify a category at submission time

Categories: `coding`, `informative_questions`, `reasoning`, `image_analysis`, `other`

### 5. Evaluation Model

Two evaluation signals are collected:

- **Best-answer selection** (required): The primary signal. User picks one response as the best. This drives win-rate metrics.
- **Numeric scores** (optional): 1-10 scores per response. Secondary signal for more granular analysis.

Both are stored in the `Evaluation` and `ResponseScore` tables and connected back to models through the `BlindPresentation` mapping.

## Data Model

```
User (1) ──▶ (*) Session (1) ──▶ (*) Prompt
                                      │
                              ┌───────┴───────┐
                              ▼               ▼
                        (*) ModelRun    (1) BlindPresentation
                              │               │
                              ▼               ▼
                        (1) Response    (1) Evaluation
                                              │
                                              ▼
                                       (*) ResponseScore
```

### Key entities

| Entity | Purpose |
|--------|---------|
| User | Optional user identity, supports ADMIN role |
| Session | Groups prompts from one user session |
| Prompt | The user's input text with category and tags |
| Model | Registry of LLM models (name, provider, active flag) |
| ModelRun | One model's attempt at answering one prompt (tracks status, latency, errors) |
| Response | The actual text response from a model |
| BlindPresentation | Randomized label→modelRun mapping for one prompt |
| Evaluation | User's judgment: which response was best |
| ResponseScore | Optional per-response numeric scores |

## Admin Dashboard

The admin dashboard provides analytics across all evaluations:

- **Average Score by Model**: Mean of all numeric scores received
- **Win Rate by Model**: Percentage of times chosen as best answer
- **Performance by Category**: Metrics broken down by prompt category
- **Latency Metrics**: Average response time per model
- **Failure Rate**: Percentage of model runs that errored
- **Recent Activity**: Latest prompts and evaluations

All metrics support filtering by category and date range.

## External API Gateway (FastAPI)

The API gateway is the primary way external projects interact with BlindBench. It is a separate Python service that proxies to the NestJS backend, adding:

### Why a separate gateway?

- **Language-appropriate**: FastAPI's auto-generated OpenAPI docs, Pydantic validation, and Python ecosystem make it ideal for a public API surface
- **Separation of concerns**: The NestJS backend handles orchestration and business logic; the gateway handles external API concerns (auth, rate limits, webhooks, SDK-friendly response shapes)
- **Independent scaling**: The gateway is stateless and can scale horizontally without affecting the backend

### Key features

1. **API key authentication**: Keys are stored as SHA-256 hashes in a gateway-managed `api_keys` table. Each key has a name, per-key rate limit, and usage counter.

2. **Rate limiting**: Per-key rate limits via slowapi/Redis. Defaults to 60 req/min, configurable per key at creation time.

3. **Webhook delivery**: Callers can provide a `webhook_url` when submitting a prompt. A background task polls the prompt status and POSTs a callback when all model runs complete.

4. **Batch operations**: `POST /v1/prompts/batch` accepts up to 20 prompts in one request.

5. **Clean response shapes**: All responses use snake_case, include navigational URLs (`status_url`, `responses_url`, `evaluate_url`), and never leak internal IDs or model identities.

6. **Auto-generated docs**: Swagger UI at `/docs`, ReDoc at `/redoc`. OpenAPI schema at `/openapi.json`.

### Request flow

```
External client
    │
    ▼  POST /v1/prompts  (X-API-Key header)
API Gateway
    │  1. Validate API key (SHA-256 lookup)
    │  2. Check rate limit
    │  3. Validate request body (Pydantic)
    │  4. Proxy to NestJS backend
    │  5. Optionally start webhook poller
    ▼
NestJS Backend
    │  (existing prompt creation + BullMQ fan-out)
    ▼
PostgreSQL + Model providers
```

## Security

- **External API**: API key authentication (`X-API-Key` header), per-key rate limiting, key revocation
- **Admin endpoints (gateway)**: Require the master admin API key
- **Admin endpoints (backend)**: Protected by `x-admin-key` header
- **Model identity**: Never exposed to frontend or external API consumers
- **CORS**: Backend allows only the frontend origin; gateway allows all origins (external API)
- **Input validation**: class-validator (NestJS), Pydantic (FastAPI)
- **Key storage**: API keys stored as SHA-256 hashes, never in plaintext

## Future Considerations

- Real provider implementations (OpenAI, Anthropic, Google, etc.)
- User authentication (OAuth)
- ELO-style ranking system
- Image input support (scaffolded in categories)
- LLM-based prompt categorization fallback
- Response streaming
- Multi-turn conversation support
- A/B testing specific model pairs
- Python SDK package for the external API
- WebSocket support for real-time response streaming in the gateway
