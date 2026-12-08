# Running Flourish Locally

This guide walks through setting up the database, FastAPI backend, local AI extraction model, and Next.js frontend on your own machine.

## Prerequisites

- Docker Desktop (or Docker Engine with Docker Compose) for PostgreSQL 16
- Python 3.12 or newer and `uv`
- Node.js 20 or newer with `npm`
- Ollama (optional, needed only if you want to test free-text AI extraction locally without AWS)

## 1. Environment variables

Copy the example environment file at the repository root:

```bash
cp .env.example .env
```

Open `.env` and replace `JWT_SECRET_KEY` with a random string of at least 32 characters. You can generate one with:

```bash
openssl rand -hex 32
```

Google sign-in (`GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`) is optional for local development. Leave those blank if you only want to use email and password authentication.

## 2. Start PostgreSQL

PostgreSQL 16 runs in a Docker container defined in `docker-compose.yml`:

```bash
docker compose up -d
```

Check that the container is healthy:

```bash
docker compose ps
```

When you are finished working, stop the database container (your data is kept in the `postgres_data` Docker volume):

```bash
docker compose down
```

## 3. Start the FastAPI backend

From the `backend` directory using `uv` (uses `backend/uv.lock` for reproducible dependency versions):

```bash
cd backend
uv sync
uv run alembic upgrade head
uv run uvicorn app.main:app --reload
```

If you prefer running commands directly from the virtual environment instead of prefixing with `uv run`, activate `backend/.venv` after `uv sync`:

```bash
cd backend
source .venv/bin/activate
alembic upgrade head
uvicorn app.main:app --reload
```

Once running, the health check is at `http://localhost:8000/health` and interactive API documentation is at `http://localhost:8000/docs`.

## 4. Set up Ollama for local free-text extraction (optional)

`.env.example` defaults to `LLM_PROVIDER=ollama` with `OLLAMA_MODEL=mistral` on `http://localhost:11434`.

If you want to use the Quick update feature locally:

1. Install Ollama from `https://ollama.com` and start it.
2. Pull the local Mistral model:

```bash
ollama pull mistral
```

The rest of the app (accounts, manual check-ins, same-day merging, and history) works without Ollama running.

## 5. Start the Next.js frontend

In a second terminal from the `frontend` directory:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` in your browser. By default the frontend talks to `http://localhost:8000`. To point it at a different API URL, set `NEXT_PUBLIC_API_URL` in `frontend/.env.local`.

## 6. Running tests and local evals

Backend unit and integration tests (fast, SQLite-backed, no Ollama or AWS calls):

```bash
uv run --directory backend pytest -v
```

With an activated `backend/.venv`, run `pytest -v` from inside `backend`.

Frontend unit tests and TypeScript check:

```bash
npm test --prefix frontend -- --run
npm run typecheck --prefix frontend
```

End-to-end Playwright journeys (requires PostgreSQL, the FastAPI backend on port `8000`, and the Next.js frontend on port `3000` to be running):

```bash
cd frontend
npx playwright install chromium
npm run test:e2e
```

Live extraction evaluation suite against local Ollama (requires Ollama running with `mistral` pulled, and saves a dated Markdown report into `docs/evals/`):

```bash
make eval-ollama
```

Or without `make`, from inside `backend` with `.venv` activated:

```bash
python -m tests.evals.runner --provider ollama --save-report
```
