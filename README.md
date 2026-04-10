# BlindBench

Blind LLM comparison platform. Submit one prompt, get responses from multiple models anonymously, then evaluate which is best — without knowing which model produced which answer.

## Architecture

- **API Gateway**: FastAPI (Python) — external API for programmatic access
- **Frontend**: Next.js 14, Tailwind CSS, shadcn/ui, Recharts
- **Backend**: NestJS, Prisma ORM, BullMQ job queue
- **Database**: PostgreSQL 16
- **Cache/Queue**: Redis 7
- **Monorepo**: npm workspaces

See [architecture.md](./architecture.md) for detailed system design.

## Quick Start

### Prerequisites

- Node.js 20+
- Python 3.11+ (for API gateway)
- Docker & Docker Compose

### 1. Start infrastructure

```bash
cd docker
docker compose -f docker-compose.dev.yml up -d
```

This starts PostgreSQL and Redis locally.

### 2. Configure environment

```bash
# Backend
cp backend/.env.example backend/.env

# Frontend
cp frontend/.env.example frontend/.env

# API Gateway
cp api-gateway/.env.example api-gateway/.env
```

Default backend `.env`:

```
DATABASE_URL=postgresql://blindbench:blindbench_dev@localhost:5432/blindbench
REDIS_URL=redis://localhost:6379
JWT_SECRET=dev-secret-change-in-production
ADMIN_API_KEY=admin-dev-key
PORT=3001
FRONTEND_URL=http://localhost:3000
```

### 3. Install dependencies

```bash
npm install
```

### 4. Set up database

```bash
cd backend
npx prisma generate
npx prisma migrate dev --name init
npx prisma db seed
cd ..
```

### 5. Set up API gateway

```bash
cd api-gateway
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cd ..
```

### 6. Start development servers

```bash
# Terminal 1 - Backend
cd backend
npm run start:dev

# Terminal 2 - Frontend
cd frontend
npm run dev

# Terminal 3 - API Gateway
cd api-gateway
uvicorn app.main:app --reload --port 8000
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:3001
- API Gateway: http://localhost:8000
- API Docs (Swagger): http://localhost:8000/docs
- API Docs (ReDoc): http://localhost:8000/redoc

### Full Docker deployment

```bash
cd docker
docker compose up --build
```

## Usage

### Submit a prompt

1. Go to http://localhost:3000
2. Click "Submit a Prompt"
3. Enter your prompt and optionally select a category
4. Wait for models to respond (mock adapters respond in 0.5-3s)

### Evaluate responses

1. After submission, you're redirected to the evaluation page
2. Read the anonymous responses (Response A, Response B, etc.)
3. Optionally score each response from 1-10
4. Select the best response (required)
5. Submit your evaluation

### Admin dashboard

1. Go to http://localhost:3000/admin
2. Enter the admin API key (default: `admin-dev-key`)
3. View model performance stats, win rates, category breakdowns

## External API (FastAPI Gateway)

The major feature of BlindBench is the **external API** — any project can integrate blind LLM comparison via simple HTTP calls.

### Getting an API key

```bash
# Use the admin key to create an API key for your project
curl -X POST http://localhost:8000/v1/admin/keys \
  -H "X-API-Key: admin-dev-key" \
  -H "Content-Type: application/json" \
  -d '{"name": "my-project"}'

# Response:
# {"id": "...", "name": "my-project", "key": "bb_k_...", ...}
```

### Full workflow example

```bash
API_KEY="bb_k_..."  # your key from above

# 1. Submit a prompt (returns immediately, 202 Accepted)
curl -X POST http://localhost:8000/v1/prompts \
  -H "X-API-Key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"content": "Explain monads in simple terms", "category": "informative_questions"}'

# 2. Poll for readiness
curl http://localhost:8000/v1/prompts/{prompt_id}/status \
  -H "X-API-Key: $API_KEY"

# 3. Once ready=true, fetch blind responses
curl http://localhost:8000/v1/prompts/{prompt_id}/responses \
  -H "X-API-Key: $API_KEY"

# 4. Submit evaluation
curl -X POST http://localhost:8000/v1/evaluations \
  -H "X-API-Key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "blind_presentation_id": "...",
    "best_response_label": "Response B",
    "scores": [
      {"response_label": "Response A", "score": 6},
      {"response_label": "Response B", "score": 9},
      {"response_label": "Response C", "score": 7}
    ]
  }'
```

### Webhook support

Instead of polling, provide a `webhook_url` when submitting a prompt:

```bash
curl -X POST http://localhost:8000/v1/prompts \
  -H "X-API-Key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "content": "Write a haiku about recursion",
    "webhook_url": "https://your-app.com/hooks/blindbench"
  }'
```

BlindBench will POST the prompt status to your URL when all responses are ready.

### Batch submission

Submit up to 20 prompts at once:

```bash
curl -X POST http://localhost:8000/v1/prompts/batch \
  -H "X-API-Key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "prompts": [
      {"content": "What is TCP?"},
      {"content": "Write fizzbuzz in Rust"}
    ]
  }'
```

### Python SDK example

```python
import httpx, time

API = "http://localhost:8000"
HEADERS = {"X-API-Key": "bb_k_..."}

# Submit
r = httpx.post(f"{API}/v1/prompts", json={"content": "What is a monad?"}, headers=HEADERS)
prompt = r.json()

# Poll
while True:
    status = httpx.get(f"{API}/v1/prompts/{prompt['id']}/status", headers=HEADERS).json()
    if status["ready"]:
        break
    time.sleep(2)

# Get blind responses
responses = httpx.get(f"{API}/v1/prompts/{prompt['id']}/responses", headers=HEADERS).json()
for resp in responses["responses"]:
    print(f"{resp['label']}: {resp['content'][:80]}...")

# Evaluate
httpx.post(f"{API}/v1/evaluations", headers=HEADERS, json={
    "blind_presentation_id": responses["blind_presentation_id"],
    "best_response_label": "Response A",
})
```

### API reference

Full interactive docs at http://localhost:8000/docs (Swagger UI) or http://localhost:8000/redoc.

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/v1/prompts` | API key | Submit a prompt for blind comparison |
| POST | `/v1/prompts/batch` | API key | Submit up to 20 prompts |
| GET | `/v1/prompts/{id}/status` | API key | Check if responses are ready |
| GET | `/v1/prompts/{id}/responses` | API key | Get anonymous responses |
| POST | `/v1/evaluations` | API key | Submit blind evaluation |
| GET | `/v1/evaluations/{id}` | API key | Get evaluation details |
| GET | `/v1/admin/stats` | Admin | Model performance metrics |
| GET | `/v1/admin/stats/category` | Admin | Stats by prompt category |
| GET | `/v1/admin/leaderboard` | Admin | Ranked model leaderboard |
| POST | `/v1/admin/keys` | Admin | Create API key |
| GET | `/v1/admin/keys` | Admin | List API keys |
| DELETE | `/v1/admin/keys/{id}` | Admin | Revoke API key |
| GET | `/health` | None | Health check |

Rate limits: 30 req/min for writes, 60-120 req/min for reads (configurable per key).

## Project Structure

```
├── api-gateway/             # FastAPI external API (Python)
│   ├── app/
│   │   ├── main.py          # FastAPI entry point
│   │   ├── config.py        # Settings
│   │   ├── routers/         # Route handlers
│   │   ├── services/        # Backend client, API keys, webhooks
│   │   ├── middleware/       # Auth & rate limiting
│   │   └── models/          # Pydantic schemas, DB models
│   ├── tests/
│   ├── Dockerfile
│   └── requirements.txt
├── backend/
│   ├── prisma/              # Schema & migrations
│   ├── src/
│   │   ├── modules/         # NestJS feature modules
│   │   │   ├── admin/       # Admin dashboard API
│   │   │   ├── auth/        # Auth guards
│   │   │   ├── categories/  # Prompt categorization
│   │   │   ├── evaluations/ # Evaluation submission
│   │   │   ├── jobs/        # BullMQ job processors
│   │   │   ├── models/      # Model registry
│   │   │   ├── prompts/     # Prompt submission
│   │   │   └── responses/   # Blind presentation
│   │   ├── providers/       # LLM provider adapters
│   │   ├── prisma/          # Prisma service
│   │   └── main.ts
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── app/             # Next.js pages
│   │   │   ├── submit/      # Prompt submission
│   │   │   ├── evaluate/    # Blind evaluation
│   │   │   └── admin/       # Admin dashboard
│   │   ├── components/      # React components
│   │   ├── hooks/           # Custom hooks
│   │   └── lib/             # Utilities & API client
│   └── package.json
├── packages/
│   └── shared/              # Shared types & constants
├── docker/
│   ├── docker-compose.yml
│   └── docker-compose.dev.yml
└── package.json             # Root workspace config
```

## Model Adapters

BlindBench uses a provider adapter pattern. Each LLM provider implements a `ModelProvider` interface:

```typescript
interface ModelProvider {
  readonly providerName: string;
  generateResponse(prompt: string, modelName: string): Promise<ModelProviderResponse>;
  isAvailable(): boolean;
}
```

### Included adapters

| Adapter | Status | Notes |
|---------|--------|-------|
| Mock | ✅ Working | 5 simulated model styles, no API key needed |
| OpenAI | 🔲 Stub | Set `OPENAI_API_KEY` to enable |
| Anthropic | 🔲 Stub | Set `ANTHROPIC_API_KEY` to enable |

To add a new provider, create a class implementing `ModelProvider` and register it in `ProviderRegistry`.

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | /api/prompts | Submit a prompt |
| GET | /api/prompts/:id | Get prompt details |
| GET | /api/responses/blind/:promptId | Get blind responses |
| POST | /api/evaluations | Submit evaluation |
| GET | /api/admin/stats | Overall model stats |
| GET | /api/admin/stats/category | Stats by category |
| GET | /api/admin/stats/recent | Recent activity |

Admin endpoints require `x-admin-key` header.

## License

MIT
