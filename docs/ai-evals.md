# AI Evaluations and Remediation Workflow

Deterministic unit tests with `FakeLLMProvider` prove that Flourish's Python mapping rules, clinical guardrails, and HTTP error responses behave reliably, and they keep CI fast and free. What unit tests cannot tell us is whether a real language model actually follows `EXTRACTION_SYSTEM_PROMPT` and `FreeTextLLMOutput` when given messy, real-world notes. This document explains how Flourish evaluates live extraction quality, what the current baselines show, how the golden dataset will grow, and the process followed when evaluations surface consistent issues.

## How the Evaluation Suite Is Built

All evaluation code lives under `backend/tests/evals/` so it stays completely separate from runtime application code (`backend/Dockerfile` never copies `tests/`).

### Condition-agnostic scorer (`scorer.py`)
`scorer.py` is intentionally decoupled from migraine-specific field names so the exact same scoring engine works as Flourish expands to other chronic conditions and custom fields. Each test case (`EvalCase`) declares expectations using dot-separated `key_path` strings (such as `episode_status`, `episode_details.vomiting`, or `custom_fields.meals`) against five generic rule types:

- `expected_exact` checks that a field matches an exact expected value.
- `expected_ranges` checks that a numeric estimate falls within acceptable `[min, max]` bounds (useful for subjective wording such as "really bad pain").
- `forbidden_values` checks anti-hallucination and negation rules (for example ensuring "wasn't sick" does not produce `episode_details.vomiting: True`).
- `expected_min_counts` checks that extracted collections (such as `medications`, `meals`, or `untracked_factors`) contain at least the expected number of items.
- `expected_list_contains` checks that a list of objects contains an item matching a subset of expected fields (such as verifying sumatriptan was captured under `category: "triptan"` without being brittle about list order).

The scoring functions themselves are verified by 11 unit tests in `backend/tests/test_eval_scorer.py`.

### Golden dataset (`golden_extraction_cases.json`)
The current baseline dataset contains 10 representative notes covering clean clinical phrasing with explicit negations, messy UK slang, voice-dictation phonetic slips ("add migraine", "so much trip tan") with minute-to-hour conversions, headache painkiller extraction, crystal-clear days with daily logs, short atomic single-field updates (exercise only, breakfast only), cycle and stress logs with night wakeups, notes containing clinically notable untracked factors (such as barometric pressure drops and caffeine), and ordinary notes that should produce zero untracked factors.

### Runner, Markdown reports, and execution paths (`runner.py`)
`runner.py` loads the golden dataset, runs each note through the real `extract_checkin_from_text()` service against the chosen provider, and produces an `EvalSuiteReport` with pass counts, pass percentage, duration, UTC timestamp, and the 5-character git commit hash.

- Default `pytest` runs never invoke live models because `backend/pyproject.toml` registers the `eval` marker and sets `addopts = "-m 'not eval'"`. Running `pytest -m eval` explicitly executes `backend/tests/evals/test_extraction_eval_live.py`, which enforces a minimum pass-rate floor (`MINIMUM_CHECK_PASS_RATE = 0.75`).
- Local Ollama runs use `make eval-ollama` (or `python -m tests.evals.runner --provider ollama --save-report`), which prints the terminal summary and saves a dated, commit-stamped Markdown report into `docs/evals/`.
- AWS Bedrock runs use the manual `workflow_dispatch` workflow `.github/workflows/eval-bedrock.yml`. It authenticates via AWS OIDC in `eu-west-2`, runs the suite against `mistral.ministral-3-14b-instruct` (or any chosen model ID), renders the formatted Markdown table directly on the GitHub Actions run summary page (`$GITHUB_STEP_SUMMARY`), and uploads `eval-report.md` as a downloadable artifact.

## Current Baseline Comparison (Commit `b97fc`)

Running the same 10-case golden suite (57 total checks) against both providers at commit `b97fc` established our initial baseline:

| Provider and model | Checks passed | Cases passing 100% | Duration | Saved report |
| :--- | :--- | :--- | :--- | :--- |
| Local Ollama (`mistral` 7B) | 51/57 (89.5%) | 6/10 | 130.9s | [2026-12-08-ollama-mistral-b97fc.md](evals/2026-12-08-ollama-mistral-b97fc.md) |
| AWS Bedrock (`mistral.ministral-3-14b-instruct`) | 54/57 (94.7%) | 8/10 | 10.0s | GitHub Actions run summary |

Comparing both reports immediately revealed useful signal: Ministral 14B 3.0 solved several misses from local 7B (such as `sleep_quality`, `day_type`, and `sleep_hours` dictation rounding) in a fraction of the time, while both models still tripped on the negation inside `messy_uk_slang_migraine` (`vomiting: True`).

## Planned Expansion of the Golden Dataset

The initial 10 cases establish a working safety net, not a finished benchmark. The dataset is planned to grow steadily in three ways:

- Regression-driven cases from real usage: whenever a genuine note in staging or daily testing produces a surprising extraction mistake, an anonymised version of that note is added to `golden_extraction_cases.json` before fixing the issue so the bug stays fixed permanently.
- Harder language and edge cases: longer multi-sentence dictation notes, mid-sentence self-corrections (such as "actually no, I didn't feel sick"), multiple medications taken hours apart with mixed responsiveness, ambiguous or approximate time phrases, and purely non-episode daily notes.
- Broader domains and future insight evals: once Flourish expands to custom user fields, other chronic pain conditions, and neurodivergent burnout or meltdown tracking, new golden suites will reuse the same `scorer.py` engine. When Epic 4 adds multi-window pattern insights and RAG risk explanations, a separate insight evaluation suite will pair deterministic safety checks (no unsafe medical diagnoses, accurate references to aggregated stats) with an LLM-as-a-judge faithfulness check where free-form reasoning cannot be checked with exact field matching alone.

## Remediation Process When Evals Show Consistent Issues

When an evaluation run flags failures, changes are never made blindly to the prompt. Instead, the team follows a structured five-step loop so fixes stay targeted and measurable.

```mermaid
flowchart TD
    fail["Eval run shows a failing check"]
    confirm["1. Confirm consistency\n(re-run 2-3 times and compare\nOllama vs Bedrock)"]
    triage["2. Identify root cause"]
    case_fix["Golden case too strict?\nRelax to range or fix expectation"]
    code_fix["Deterministic rule gap?\nAdd unit test + Python guardrail\nin extraction_service.py"]
    prompt_fix["Ambiguous prompt or schema?\nRefine one Field description\nor prompt rule"]
    model_fix["Model capability limit?\nDocument gap, evaluate stronger\nmodel, or add fallback"]
    verify["3. Run fast pytest + live evals\n(check for regressions)"]
    record["4. Save dated report in docs/evals/\nwith commit hash"]

    fail --> confirm
    confirm --> triage
    triage --> case_fix
    triage --> code_fix
    triage --> prompt_fix
    triage --> model_fix
    case_fix --> verify
    code_fix --> verify
    prompt_fix --> verify
    model_fix --> verify
    verify --> record
```

### 1. Confirm it is consistent rather than one-off variance
Even at temperature `0`, language models can occasionally vary across minor phrasing edge cases. Before changing code, re-run the suite two or three times and compare the local Ollama report against the AWS Bedrock report. A failure that appears repeatedly across runs, especially on the staging Bedrock model, is a real signal worth investigating.

### 2. Triage the root cause into the right bucket
Look at the raw model output for the failing case and classify the problem before editing anything:

- Overly strict golden case: if the model produced a reasonable interpretation (for example `5.8` hours versus `5.5` hours on an approximate spoken note), adjust the golden case to an `expected_ranges` check rather than over-tuning the prompt to memorise one phrasing.
- Deterministic post-processing gap: if the model extracted the right facts in a slightly messy shape (such as unrounded floats, placeholder strings like `"N/A"`, or omitting `episode_status` while populating migraine symptoms), prefer fixing it deterministically in `extraction_service.py` backed by a fast unit test in `test_checkin_extraction.py`. Python rules are 100% reliable and never regress.
- Ambiguous prompt or schema description: if the model consistently misinterprets a field (for example confusing UK slang negation for `vomiting: true`, or defaulting unmentioned `water_litres` to `0.0` instead of `null`), tighten the relevant Pydantic `Field(description=...)` in `extraction.py` or add one crisp rule or example to `EXTRACTION_SYSTEM_PROMPT`.
- Model capability limit: if small local Mistral 7B struggles on nuanced phrasing while AWS Bedrock Ministral 14B 3.0 passes cleanly, decide whether that dev-only difference is acceptable (remembering the user always reviews extracted fields before saving) or whether a newer model version should be evaluated using the `model_id` input on `eval-bedrock.yml`.

### 3. Change one thing at a time
Avoid editing the prompt, schema descriptions, post-processing code, and golden expectations in the same iteration. Making one focused change at a time makes it obvious what actually moved the score.

### 4. Re-run both unit tests and full live evals
Run `pytest` to confirm all deterministic guardrails still pass, then run the full golden suite (not only the single failing case) against both Ollama and Bedrock. Prompt changes that fix one failure can easily introduce regressions elsewhere, so checking the full pass rate and every previously passing case is essential before merging.

### 5. Save the updated baseline report
When a meaningful prompt, schema, or model change is ready to commit, save the updated Markdown report in `docs/evals/` with its date and commit hash. Keeping before-and-after reports in git gives a transparent audit trail of how extraction accuracy evolved over time.
