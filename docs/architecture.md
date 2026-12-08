# Flourish Architecture

This document explains how Flourish is put together, zooming in one level at a time following the C4 model (System Context, Containers, Components, and Planned Evolution). The first three levels describe what is built and running today. Level 4 describes how the design is set up to grow next.

## Level 1: System Context

At the highest level, someone uses Flourish in their web browser. Flourish talks to Google if the user chooses Google sign-in, and to an AI language model when turning a quick free-text note into structured fields. Future connectors for health wearables and third-party tracking apps will feed into the same system.

```mermaid
flowchart LR
    user["Person using Flourish\n(Web browser)"]
    flourish["Flourish\nChronic condition tracking app"]
    google["Google\n(Optional sign-in)"]
    ai["AI language model\n(AWS Bedrock in staging,\nlocal Ollama in dev)"]
    wearables["Wearables and health apps\n(Planned: Garmin, Apple Health,\nGoogle Health Connect)"]

    user -->|"Daily logs, quick notes,\nhistory"| flourish
    flourish -->|"Optional OAuth sign-in"| google
    flourish -->|"Extract structured fields\nfrom free-text notes"| ai
    wearables -.->|"Planned daily data sync"| flourish
```

## Level 2: Containers (Live Staging Setup)

Inside Flourish, the live staging environment runs in AWS London (`eu-west-2`). Amazon CloudFront sits in front of both the web app and the API so everything is served from one HTTPS address, which keeps browser sign-in cookies simple and secure.

```mermaid
flowchart TD
    browser["Web Browser"]
    cf["Amazon CloudFront\n(Single HTTPS entry point)"]
    web["Next.js Web App\n(AWS Lambda container)"]
    api["FastAPI Backend\n(AWS Lambda container)"]
    db["PostgreSQL 16\n(AWS RDS)"]
    bedrock["AWS Bedrock\n(Ministral 14B 3.0)"]
    google["Google OAuth 2.0"]

    browser -->|"HTTPS"| cf
    cf -->|"Page requests"| web
    cf -->|"/api/* with origin header"| api
    api -->|"SQL over SSL"| db
    api -->|"Free-text extraction"| bedrock
    api -->|"Optional sign-in"| google
```

Local development uses the exact same codebase with zero code changes. Environment settings swap AWS RDS for a local Docker PostgreSQL container and swap AWS Bedrock for Mistral 7B running locally through Ollama.

Automated CI runs in GitHub Actions on every push (backend tests, frontend unit tests, TypeScript check, production build, and Playwright end-to-end tests against a temporary PostgreSQL container). When CI passes on `main`, a deployment workflow authenticates to AWS via OIDC, pushes updated container images to Amazon ECR, runs Alembic database migrations against staging RDS, and updates both Lambda functions. A separate manual GitHub Actions workflow runs extraction accuracy evaluations against AWS Bedrock on demand and renders a Markdown comparison report directly in GitHub.

## Level 3: Inside the Backend and the Quick Update Flow

The FastAPI backend is split into four clear layers so web handling, business rules, database access, and AI calls do not tangle together.

```mermaid
flowchart LR
    routes["API Routes\n(auth, checkins)"]
    services["Service Layer\n(auth, same-day merge,\nextraction rules)"]
    models["Data Layer\n(SQLAlchemy models,\nAlembic migrations)"]
    adapter["AI Provider Adapter\n(shared interface)"]
    ollama["Ollama Provider\n(local dev)"]
    bedrock["Bedrock Provider\n(AWS staging)"]

    routes --> services
    services --> models
    services --> adapter
    adapter --> ollama
    adapter --> bedrock
```

Keeping routes thin means the important rules (such as same-day merging, conflict checks, and cleaning up AI output) live in plain Python service functions that are fast to test in isolation. Putting Ollama and AWS Bedrock behind one shared adapter interface means switching models or providers never changes the rest of the application.

When a user types or dictates a quick update, the AI never writes directly to the database. It prepares a short review draft showing only the details mentioned in that note, so the user stays in control without having to scroll through a full form.

```mermaid
sequenceDiagram
    participant U as User
    participant W as Web App
    participant A as FastAPI Backend
    participant M as AI Model
    participant D as PostgreSQL

    U->>W: Types or dictates a quick note
    W->>A: POST /api/v1/checkins/extract
    A->>M: Note text and expected JSON schema
    M-->>A: Structured JSON response
    A-->>W: Cleaned draft (only mentioned fields)
    W-->>U: Focused review modal
    U->>W: Adjusts if needed and confirms save
    W->>A: POST /api/v1/checkins (source free_text)
    A->>D: Save or merge into today's record
    alt Scalar field conflicts with an earlier entry today
        A-->>W: 409 Conflict (existing vs new values)
        W-->>U: Confirmation modal
        U->>W: Confirms replacement
        W->>A: Retry with on_conflict replace
        A->>D: Update today's record
    end
    A-->>W: Saved check-in
    W-->>U: Updated Today's log
```

## Level 4: Designed to Grow (Planned Evolution)

Two planned shifts build directly on the seams already in place today.

The first is multi-horizon pattern analysis. Chronic conditions rarely follow neat short-term rules, and meaningful patterns often emerge across seasons, hormonal cycles, and life periods spanning a year or more. Rather than feeding months or years of raw notes straight into an AI model (which becomes slow, costly, and unreliable), the planned analysis pipeline computes deterministic statistics in SQL and Python across multiple time horizons: short-term buildup over recent days, medium-term trends over weeks and months, and long-term personal baselines over 1+ years. Only that compact statistical summary is passed to the AI model to generate a live RAG (red, amber, green) risk indicator, explain which current triggers are compounding, suggest practical prevention actions, and highlight recurring untracked factors that might be worth promoting into regular custom fields.

The second is expanding beyond migraines. The separation between daily activity/factor logs and flare-up episode records is about what each side captures rather than treating daily factors as fixed or universal. Daily logs track the choices, routines, and circumstances happening day to day regardless of whether a flare-up occurs, and can be just as personal and customisable as episode records (some factors like sleep or hydration are common, while others such as cycle day or bespoke personal triggers only apply to specific people). Episode records track actual flare-ups (symptoms, severity, duration, treatments, and responsiveness), supporting not just risk alerts but also analysis of likely severity, medication responsiveness, and what helps shorten or soften an attack. Both sides allow custom data and remain closely intertwined during analysis, because frequent medication can itself act as a trigger and a flare-up often shapes the choices someone can make that day. Today's service layer already separates daily-factor mapping from episode mapping so the single `check_ins` table can split cleanly into `daily_logs` plus pluggable `condition_episodes` modules alongside third-party wearable syncs.

```mermaid
flowchart LR
    sources["Manual check-ins,\nQuick notes,\nPlanned wearables"]
    storage["Customisable daily_logs +\npluggable condition_episodes"]
    aggregator["Deterministic Aggregator\n(SQL and Python:\ndays, months, 1+ years)"]
    insights["AI Insights Model\n(Mistral on Bedrock)"]
    dashboard["Dashboard Overview\n(Live RAG risk status,\ntimelines, tailored actions,\ncustom field suggestions)"]

    sources --> storage
    storage --> aggregator
    aggregator --> insights
    insights --> dashboard
```

For a closer look at the database tables, flexible JSONB fields, and planned vector search foundations, see [Data model and storage design](data-model.md).

## Key Decisions and Why

### Portable containers on AWS Lambda
Both the frontend and backend are packaged as standard Linux containers running on AWS Lambda behind CloudFront. This keeps staging costs very low while avoiding lock-in to Lambda-specific frameworks. Because Lambda instances spin up and down independently, the backend automatically switches SQLAlchemy to `NullPool` when running in Lambda so database connections are not held open and exhausted on RDS.

### Same-day merging without silent overwrites
People living with chronic conditions often log in small pieces as energy allows rather than filling in one long form at night. Submissions on the same day merge automatically into a single daily record. If a new submission changes a single-value field already logged earlier that day, the API returns `409 Conflict` with both values so the user can confirm before replacing anything. Untracked factors spotted in free-text notes append silently in the background so they never interrupt logging.

### Human-in-the-loop AI with measurable accuracy
AI extraction is treated as a drafting assistant rather than a source of truth. Every extracted draft goes through a focused review modal before saving, and the original note is preserved verbatim alongside the structured fields. To measure whether prompt edits or model choices actually help, a condition-agnostic evaluation suite scores real model outputs against golden test notes, producing dated Markdown reports locally via `make eval-ollama` or against AWS Bedrock in GitHub Actions.

### Straightforward security defaults
Short-lived access tokens stay in browser memory rather than `localStorage`, while refresh tokens live in HTTP-only cookies. Every check-in endpoint scopes queries strictly to the signed-in user so one account can never read or delete another account's entries. On AWS staging, an `X-Origin-Verify` header ensures API traffic arrives through CloudFront rather than bypassing it directly.
