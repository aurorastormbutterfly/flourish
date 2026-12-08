# AI Integration: Free-Text Check-In Extraction

This document covers the AI integration currently built and running in Flourish: turning a typed or voice-dictated quick note into a structured check-in draft for the user to review before saving. It briefly summarises how the frontend fits in, then focuses on the backend modules, how they interact, and the deterministic guardrails around the model output.

## Overall Flow Summary

On the `/checkin` page, `<FreeTextNoteSection />` lets the user type a short note or dictate one continuously using the browser Web Speech API (`frontend/src/lib/useSpeechDictation.ts`, configured for `en-GB` with stop-phrase trimming such as "stop dictating"). Clicking **Review & log** calls `POST /api/v1/checkins/extract` with the note text.

The backend returns a `CheckInExtractionResponse` draft containing only the fields detected in that note, plus `raw_text` and any `untracked_factors`. The frontend opens `<ExtractionReviewDialog />` showing only those extracted fields so the user can check or edit them without scrolling through an entire form. Only when the user clicks save does the frontend call `POST /api/v1/checkins` with `source: "free_text"`, preserving `raw_text` verbatim and merging into today's database record (pausing with a confirmation modal if any scalar field conflicts with an earlier entry that day).

## Backend Module Interactions

The backend separates HTTP handling, extraction rules, schema definitions, and model transport into distinct modules so each layer can be tested and swapped independently.

```mermaid
flowchart TD
    route["API Route\nbackend/app/api/routes/checkins.py\nPOST /api/v1/checkins/extract"]
    dep["Dependency Injection\nbackend/app/api/dependencies.py\nget_llm_provider()"]
    app_factory["App Wiring\nbackend/app/factory.py +\nbackend/app/ai/factory.py"]
    service["Extraction Service\nbackend/app/services/extraction_service.py\nextract_checkin_from_text()"]
    schema["Extraction Schemas\nbackend/app/schemas/extraction.py\nFreeTextLLMOutput"]
    base["Shared AI Protocol & Helpers\nbackend/app/ai/base.py\nLLMProviderProtocol, parse_structured_json()"]
    ollama["OllamaProvider\nbackend/app/ai/ollama_provider.py\nLocal Mistral 7B"]
    bedrock["BedrockProvider\nbackend/app/ai/bedrock_provider.py\nAWS Bedrock Ministral 14B 3.0"]
    checkin_svc["Check-In Persistence\nbackend/app/services/checkin_service.py\nSame-day merge & silent factor append"]

    app_factory -->|"Creates once on startup\n(app.state.llm_provider)"| dep
    route --> dep
    route -->|"Passes raw_text and provider"| service
    service -->|"Sends prompt + FreeTextLLMOutput"| base
    schema -.->|"JSON Schema + Pydantic validation"| base
    base -->|"LLM_PROVIDER=ollama"| ollama
    base -->|"LLM_PROVIDER=bedrock"| bedrock
    service -->|"Returns CheckInExtractionResponse"| route
    route -.->|"Confirmed draft saved via\nPOST /api/v1/checkins"| checkin_svc
```

## Wiring and Provider Abstraction (`backend/app/ai/`)

### Startup configuration and dependency injection
`backend/app/config.py` reads `LLM_PROVIDER` (`"ollama"` or `"bedrock"`), `OLLAMA_BASE_URL`, `OLLAMA_MODEL`, `BEDROCK_REGION`, `BEDROCK_MODEL_ID`, and `LLM_TIMEOUT_SECONDS`. When `create_app()` runs in `backend/app/factory.py`, it calls `create_llm_provider(settings)` in `backend/app/ai/factory.py` and attaches the resulting instance to `app.state.llm_provider`. Tests can pass a `FakeLLMProvider` directly into `create_app(settings, llm_provider=...)` so endpoint tests never make network calls. Routes receive the active provider through FastAPI dependency injection via `get_llm_provider()` in `backend/app/api/dependencies.py`.

### Shared protocol and strict JSON parsing (`base.py`)
`LLMProviderProtocol` defines one method: `generate_structured(system_prompt, user_prompt, response_model)`. Both providers share three utilities in `backend/app/ai/base.py`:

- `build_json_schema_system_prompt()` serialises `response_model.model_json_schema()` directly into the system prompt with instructions to return a single JSON object without extra commentary.
- `strip_markdown_code_fence()` and `parse_structured_json()` remove any accidental Markdown code fences and validate the JSON string through `response_model.model_validate_json()`. Empty replies or schema mismatches raise `AIResponseFormatError`.
- Network errors, timeouts, and upstream API errors raise `AIProviderUnavailableError`.

### Local Ollama vs AWS Bedrock providers
`OllamaProvider` (`ollama_provider.py`) calls `/api/chat` over `httpx` with `stream: false`, `options.temperature: 0`, and `format` set to the Pydantic JSON Schema. Crucially, Ollama's `format` parameter constrains output tokens at generation time without showing field descriptions inside the prompt context, so `OllamaProvider` sends both `format` and `build_json_schema_system_prompt()`. It accepts an optional `httpx.BaseTransport` for deterministic unit tests.

`BedrockProvider` (`bedrock_provider.py`) calls AWS Bedrock's Converse API with `inferenceConfig={"temperature": 0.0}` (defaulting to `mistral.ministral-3-14b-instruct` in `eu-west-2`). Its `boto3` `bedrock-runtime` client is created lazily inside `_get_client()` on the first actual call rather than during app startup, preventing test suites and local development from blocking on AWS metadata lookups.

## Extraction Schema and Deterministic Guardrails

### Flat model output schema (`backend/app/schemas/extraction.py`)
Smaller instruction models are noticeably more reliable when filling a flat JSON object than deeply nested trees. `extraction.py` defines `EpisodeExtractionFields` and `DailyHabitExtractionFields` separately for clarity, then composes them into a single flat `FreeTextLLMOutput` model with explicit Pydantic `Field(description=...)` guidance (including decimal-hour examples such as `15 minutes -> 0.25` and medication category rules). All optional fields default to `None`, `{}`, or `[]` so the model only fills what the note actually mentions.

### Post-processing and clinical rules (`backend/app/services/extraction_service.py`)
`extract_checkin_from_text(raw_text, llm_provider)` calls the provider with `EXTRACTION_SYSTEM_PROMPT` and `FreeTextLLMOutput`, then runs deterministic Python cleanup before returning `CheckInExtractionResponse`:

- `_resolve_episode_status()` infers `"migraine"` if the model omitted `episode_status` due to a dictation typo (such as "add migraine") while still extracting clear migraine indicators like `pain_severity`, `with_aura`, `nausea`, `vomiting`, or a triptan. It infers `"headache"` if `headache_intensity` was extracted without an explicit status.
- `_extract_episode_fields()` maps episode fields into `episode_details` and enforces current clinical guardrails in code rather than trusting the prompt alone. For a `"headache"`, it strips `pain_severity` and filters out triptans; for `"crystal_clear"` or unstated head status, it clears `pain_severity` and returns `{}`.
- `_build_duration_fields()` drops redundant total `duration_hours` whenever split `duration_pre_meds_hours` or `duration_post_meds_hours` are present, and `_round_optional()` rounds extracted floats to 2 decimal places so repeating decimals from minute conversions (such as `5.8333333`) stay clean in the review UI.
- `_clean_other_symptoms()` and `_clean_untracked_factors()` strip filler placeholders (`"None"`, `"null"`, `"N/A"`, `"unknown"`, `"not mentioned"`) that smaller models sometimes emit instead of leaving dictionaries or lists empty.
- `_extract_daily_habit_fields()` maps daily activity and circumstance fields into `sleep_hours`, `cycle_day`, and `custom_fields`, automatically calculating `meals_count` whenever meals are extracted.

## Route Error Mapping and Saving Free-Text Entries

In `backend/app/api/routes/checkins.py`, `POST /api/v1/checkins/extract` rejects unauthenticated calls (`401`) and blank notes (`422` via `CheckInExtractRequest`), then translates provider exceptions into clean HTTP responses: `AIProviderUnavailableError` becomes `503 Service Unavailable`, and `AIResponseFormatError` becomes `502 Bad Gateway` with a plain message prompting the user to retry or enter details manually.

When the user confirms the reviewed draft and calls `POST /api/v1/checkins`, `checkin_service.py` saves `source="free_text"` and `raw_text` verbatim. During same-day merging, `untracked_factors` is listed in `NON_CONFLICTING_CUSTOM_FIELDS`, so factors spotted across separate notes on the same day append silently into `custom_fields.untracked_factors` without triggering a `409 Conflict` modal.

For how extraction accuracy is measured across local Ollama and AWS Bedrock, and how recurring extraction issues are handled, see [AI evaluation suite and remediation workflow](ai-evals.md).
