# Flourish

Flourish is a planned API-first chronic condition tracking platform, starting with migraines. The goal is to combine low-friction check-ins, free-text notes, and multi-window pattern analysis to spot compounding flare-up triggers early and suggest practical prevention tactics.

## Running Locally

### 1. Local Database (PostgreSQL)

PostgreSQL runs locally through Docker Compose.

1. Copy the example environment file and set a real random `JWT_SECRET_KEY` (at least 32 characters, e.g. via `openssl rand -hex 32`):

   ```bash
   cp .env.example .env
   ```

2. Start PostgreSQL:

   ```bash
   docker compose up -d
   ```

3. Check that the container is healthy:

   ```bash
   docker compose ps
   ```

4. Stop PostgreSQL when finished (data is kept in the `postgres_data` volume):

   ```bash
   docker compose down
   ```

### 2. Backend (FastAPI)

Requires Python 3.12+ and `uv`.

1. Install backend dependencies:

   ```bash
   cd backend
   uv sync
   ```

2. Run database migrations (requires PostgreSQL from step 1 to be running):

   ```bash
   uv run alembic upgrade head
   ```

3. Start the development server:

   ```bash
   uv run uvicorn app.main:app --reload
   ```

4. Verify the health endpoint at `http://localhost:8000/health` (interactive API docs are available at `http://localhost:8000/docs`).

5. Run the backend test suite:

   ```bash
   uv run pytest
   ```

### 3. Frontend (Next.js + SCSS Modules)

Requires Node.js 20+ and `npm`.

1. Install frontend dependencies:

   ```bash
   cd frontend
   npm install
   ```

2. Start the development server:

   ```bash
   npm run dev
   ```

3. Open `http://localhost:3000` in your browser. With the backend running on port `8000`, the page should show **Connected** (`flourish-api`).
   *(To point the frontend at a different API URL, set `NEXT_PUBLIC_API_URL` in `frontend/.env.local`.)*

4. Run the frontend test suite and type check:

   ```bash
   npm test
   npm run typecheck
   ```

5. Run the Playwright end-to-end user journey (requires PostgreSQL, the FastAPI backend on port `8000`, and the Next.js frontend on port `3000` to be running):

   ```bash
   npx playwright install chromium
   npm run test:e2e
   ```

