# Testing Strategy

Flourish is built test-first using a balanced set of automated tests alongside a separate evaluation suite for AI extraction. Fast unit and component tests catch most issues in seconds, browser tests verify real user journeys against a running database, and live AI evaluations measure real model accuracy without slowing down everyday development.

| Layer | Tools | What it covers | When it runs |
| --- | --- | --- | --- |
| Backend unit and API tests | pytest, FastAPI test client | Auth, permissions, validation, same-day merging, AI provider handling, and database migrations | Every push and pull request |
| Frontend unit and component tests | Vitest, React Testing Library, TypeScript | Form state, conflict and review dialogs, session refresh, draft recovery, and accessibility behaviour | Every push and pull request |
| End-to-end browser journeys | Playwright | Full-stack user flows across Next.js, FastAPI, and PostgreSQL | Every push and pull request |
| Live AI extraction evals | Custom Python runner | Real extraction accuracy against Ollama locally and AWS Bedrock in the cloud | Manually on demand |

## Core principles

- Tests serve as living documentation. We favour focused, atomic tests that verify one clear behaviour (generally one or two assertions) so expected behaviour is obvious and failures immediately pinpoint what broke.
- Test names describe user or business requirements rather than internal implementation details, even at the unit test level.
- Test inputs use semantic, self-explanatory values (such as realistic symptom notes or clear placeholders like `test-provider`) so a reader can tell straight away which values matter to the assertion and which are only there for set-up.
- UI and browser tests interact with the app the way a person does, locating controls by accessible roles and labels and waiting for real screen updates rather than fixed timers.
- Everyday tests never make external network calls. Google sign-in and AI providers are stubbed with predictable fakes so the default suite stays fast and repeatable, while live AI evaluations stay separate to avoid flaky CI runs or unexpected model costs.
- Every test starts from an isolated state: backend tests get a fresh temporary database per test, frontend tests clear shared browser storage before each run, and end-to-end tests clean up their own check-ins before and after every journey.

## How each layer is structured

### Backend tests (`backend/tests/`)
Backend tests are split into files by feature area (authentication, check-ins, same-day merging, AI providers, free-text extraction, and evaluation tooling) and organised inside each file into descriptive `Test*` classes so related behaviours are easy to scan. Pure domain logic such as merge conflict detection and extraction scoring is unit tested directly with no database set-up, while API routes and Alembic migrations are tested end-to-end against fresh temporary databases.

### Frontend tests (`frontend/src/`)
Frontend tests are co-located directly next to the module or component they verify (`*.test.ts` and `*.test.tsx`). Pure helper modules (draft building, payload validation, meal merging, theme cookies, and `sessionStorage` draft recovery) are unit tested directly without rendering a DOM, while component tests render real React components and interact through accessible roles and labels. Static TypeScript checking and a full Next.js production build run alongside the test suite.

### End-to-end browser tests (`frontend/e2e/`)
Playwright runs real Chromium browser journeys against PostgreSQL, FastAPI, and Next.js using page objects (`AuthPage`, `CheckInPage`, `DashboardPage`) so layout tweaks stay separated from test intent. After signing in a fresh test user once, the suite verifies core journeys end to end:

- Logging sleep, meals, and afternoon habits separately over a single day, reloading to confirm persistence, and filtering history on `/dashboard`.
- Submitting overlapping meals and sleep values on the same day, then resolving both confirmation dialogs in sequence.
- Submitting a quick free-text note, editing the extracted values in the review modal, and saving them to PostgreSQL (with only the AI extraction endpoint stubbed so the browser flow stays predictable).

### Live AI evaluations (`backend/tests/evals/`)
Real AI extraction quality is measured separately against a golden dataset of realistic notes using local Ollama or AWS Bedrock. See [AI evaluations and remediation workflow](ai-evals.md) for the scoring rules, baseline scores, and improvement process.

## Continuous integration pipeline

Every push and pull request runs automated checks in GitHub Actions (`.github/workflows/ci.yml`), and staging only deploys automatically once the full pipeline passes on `main`.

```mermaid
flowchart LR
    push["Push to main"] --> backend["Backend tests\n(pytest)"]
    push --> frontend["Frontend checks\n(Vitest, typecheck, build)"]
    backend --> e2e["Browser E2E tests\n(Playwright + Postgres)"]
    frontend --> e2e
    e2e --> deploy["Deploy to AWS staging"]
```

## Running tests locally

Run the backend suite (using `uv`, or run `pytest -v` directly inside an activated `backend/.venv`):

```bash
uv run --directory backend pytest -v
```

Run the frontend unit tests and TypeScript check:

```bash
npm test --prefix frontend -- --run
npm run typecheck --prefix frontend
```

Run the Playwright browser journeys (with Docker Postgres, FastAPI on port `8000`, and Next.js on port `3000` running):

```bash
npm run test:e2e --prefix frontend
```

Run the local Ollama extraction evaluation and save a Markdown report:

```bash
make eval-ollama
```
