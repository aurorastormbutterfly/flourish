# Flourish Data Model and Storage Design

This document explains how Flourish stores user accounts, daily tracking data, and flare-up records in PostgreSQL 16, why the schema combines fixed columns with flexible JSONB objects, and how today's structure prepares for long-term analysis, user customisation, and future vector search.

## Current Database Schema

Flourish currently uses three relational tables managed through hand-reviewed Alembic migrations (`backend/migrations/versions/0001` through `0004`).

```mermaid
erDiagram
    users ||--o{ oauth_accounts : "links"
    users ||--o{ check_ins : "records"

    users {
        uuid id PK
        varchar email UK
        text hashed_password "nullable for OAuth-only accounts"
        varchar full_name "nullable"
        timestamptz created_at
        timestamptz updated_at
    }

    oauth_accounts {
        uuid id PK
        uuid user_id FK
        varchar provider
        varchar provider_user_id
        timestamptz created_at
    }

    check_ins {
        uuid id PK
        uuid user_id FK
        timestamptz recorded_at
        varchar episode_status "nullable: crystal_clear, headache, migraine"
        smallint pain_severity "nullable, 1 to 10"
        numeric sleep_hours "nullable, 0 to 24"
        smallint cycle_day "nullable, 1 to 40"
        jsonb episode_details "symptoms, meds, durations, other_symptoms"
        jsonb custom_fields "daily factors, meals, untracked_factors"
        text raw_text "nullable, verbatim free-text note"
        varchar source "manual, free_text, future wearables"
        timestamptz created_at
    }
```

A few database-level safeguards are enforced directly in PostgreSQL alongside Pydantic validation in the API:

- `users.email` has a unique index, and `oauth_accounts` has a composite unique constraint on `(provider, provider_user_id)` so a linked Google account stays tied to the same user even if their email changes later.
- Deleting a user cascades cleanly to both `oauth_accounts` and `check_ins`.
- `check_ins` enforces numeric range check constraints (`pain_severity` 1 to 10, `sleep_hours` 0 to 24, `cycle_day` 1 to 40) and has a composite index on `(user_id, recorded_at)` so per-user timeline queries and same-day lookups stay fast as history grows past a year.
- `check_ins.episode_status` is nullable so someone can log a quick sleep or meal update in the morning without being forced to log head status yet.

## Why Named Columns Plus Flexible JSONB Objects

Chronic conditions are too varied to force every detail into rigid database columns, yet pure document storage makes fast numerical queries and strict range checks harder. Flourish uses a hybrid relational plus JSONB design in PostgreSQL so each kind of data gets the right trade-off.

### Named columns for core indexing and fast maths
Fields that are queried on almost every screen or aggregated over long windows live as typed columns (`recorded_at`, `episode_status`, `pain_severity`, `sleep_hours`, `cycle_day`, `source`, `raw_text`). PostgreSQL can index them directly, enforce numeric bounds at the database level, and compute averages or frequency counts across 1+ years of history in milliseconds. Note that `cycle_day` is nullable and lives as a named column from the initial migraine proof of concept; as per-user field customisation is added, non-universal fields can be hidden or managed alongside user-defined factors.

### Flexible JSONB objects on both sides of the data
Both `episode_details` and `custom_fields` are stored as PostgreSQL `JSONB` (binary JSON that supports indexing and querying inside SQL). Keeping flexible storage on both sides reflects how the two halves of tracking actually work.

`custom_fields` stores day-to-day activities, routines, and possible contributing factors regardless of whether a flare-up happens that day. Today this includes bedtime, sleep quality, night wakeups, hydration, structured meals with automatic `meals_count`, exercise minutes and intensity, day type, stress level, and `untracked_factors` extracted from free-text notes. Because it is JSONB, users will be able to track absolutely anything they suspect helps or harms them (positive protective habits as well as triggers) without needing database migrations.

`episode_details` stores what actually happened during a flare-up: aura, nausea, vomiting, structured medication entries (category, name, dose, responsiveness), split pre-medication and post-medication durations, headache intensity, and an open `other_symptoms` dictionary for symptoms outside the standard fields. Storing rich episode details supports much more than binary risk alerts; it allows future analysis to examine likely severity, duration, medication responsiveness, and what actions help soften or shorten an attack even when it cannot be prevented outright.

Although daily factors and flare-up details are stored in distinct JSONB objects so each has a clear meaning, analysis is designed to read across both together. The two sides interact in both directions: frequent acute medication logged in `episode_details` can itself become a trigger (such as medication overuse headaches), while having a flare-up often explains why someone exercised less or ate differently in `custom_fields` that same day.

## How This Enables AI Extraction, Analysis, and Customisation

### Free-text AI extraction
When a user types or dictates a quick note, the AI model extracts fields into a structured schema (`FreeTextLLMOutput`) that maps cleanly into the named columns, `episode_details`, and `custom_fields`. If the user mentions something potentially relevant that is not a standard field yet (for example, high caffeine, a thunderstorm, or skipping glasses), the model places it into `custom_fields.untracked_factors` as `{name, value, reason}` while `raw_text` keeps the user's exact words verbatim. Same-day submissions automatically merge non-conflicting fields, append meals and `untracked_factors`, and pause with a `409 Conflict` confirmation prompt before overwriting an existing scalar value.

### Multi-horizon deterministic analysis
Because real chronic condition patterns often emerge across seasons, hormonal shifts, and life changes spanning a year or more, Flourish is designed to run deterministic SQL and Python calculations over named columns and JSONB keys across multiple time horizons (recent days, weeks, months, and 1+ year personal baselines) before passing a compact statistical summary to the AI model. Keeping raw maths in PostgreSQL and Python keeps analysis accurate, explainable, and affordable even with years of data. Counting recurring entries inside `untracked_factors` also lets the app suggest promoting repeated factors into dedicated custom fields.

### Growing into multiple conditions and wearables
The backend service layer already separates daily-factor mapping from migraine-episode mapping, and every `check_ins` row already carries a `source` column (`manual`, `free_text`, ready for wearable syncs alongside a future `external_id` for deduplication). As Flourish expands beyond migraines into other chronic pain and neurodivergent conditions, `check_ins` can split cleanly into `daily_logs` and `condition_episodes` (keyed by `condition_type`) using the same hybrid relational plus JSONB pattern.

## Planned Vector Search (`pgvector`) and Foundations Already in Place

Deterministic SQL and Python aggregation handles numbers, dates, and structured counts well, yet it cannot easily connect messy human phrasing across long periods of time. That is where vector embeddings are planned to complement (not replace) structured queries.

### How vectors are planned to be used
- Finding similar past episodes and notes across 1+ years of history even when described in different words (for example, matching a note about feeling "wired and squinting at screens" with an entry months earlier describing "buzzing head and glare sensitivity before a two-day migraine").
- Grouping synonymous items inside `untracked_factors` (such as `"thunderstorm"`, `"stormy weather"`, and `"pressure drop"`) so the app recognises they are the same recurring factor before suggesting a new custom field.
- Retrieving the handful of most relevant past flare-ups and what actually helped shorten or ease them (retrieval-augmented generation) when drafting live, personalised advice, without stuffing hundreds of old diary entries into an AI prompt.

### Foundations already built today
- PostgreSQL 16 on AWS RDS supports the `pgvector` extension natively, so embeddings can be stored in the same database alongside relational check-in rows (for example, in a dedicated `check_in_embeddings` table keyed by `check_in_id` and `user_id`). Keeping vectors in Postgres means every similarity search can filter strictly by `user_id` inside the same SQL query with no separate vector database to synchronise or secure.
- Every free-text check-in already saves the user's verbatim `raw_text` and structured `untracked_factors`, preserving the exact narrative context needed to backfill and generate embeddings cleanly later.
- The `source` column distinguishes human-written notes (`free_text`) from structured manual logs or future wearable syncs, so embedding jobs can target meaningful narrative entries and daily summaries rather than noisy raw sensor ticks.
- The provider adapter pattern in `backend/app/ai/` isolates model calls behind a shared interface, making it straightforward to add an embedding provider (such as Amazon Titan Embeddings on AWS Bedrock or local Ollama embeddings) without changing the rest of the backend.
