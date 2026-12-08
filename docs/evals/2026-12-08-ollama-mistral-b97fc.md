# Extraction Eval Report

- **Provider:** `ollama:mistral`
- **Run at:** 2026-12-08 19:12 UTC
- **Commit:** `b97fc`
- **Checks passed:** 51/57 (89.5%)
- **Cases passed:** 6/10
- **Duration:** 130.9s

| Case | Status | Checks | Failures |
| --- | --- | --- | --- |
| `clean_migraine_with_negations` | PASS | 6/6 | None |
| `messy_uk_slang_migraine` | FAIL | 6/8 | `forbidden:episode_details.vomiting`: must not be True, got True<br>`forbidden:custom_fields.woke_in_night`: must not be True, got True |
| `voice_dictation_slips_and_minutes` | FAIL | 6/7 | `exact:sleep_hours`: expected 5.5, got 5.8 |
| `headache_with_painkiller` | PASS | 5/5 | None |
| `crystal_clear_day_with_daily_log` | FAIL | 7/8 | `exact:custom_fields.sleep_quality`: expected 'good', got None |
| `atomic_exercise_update` | PASS | 3/3 | None |
| `atomic_breakfast_update` | PASS | 4/4 | None |
| `cycle_stress_and_night_wakeups` | FAIL | 7/9 | `exact:custom_fields.day_type`: expected 'work_day', got None<br>`exact:custom_fields.sleep_quality`: expected 'poor', got None |
| `clinically_notable_untracked_factors` | PASS | 2/2 | None |
| `ordinary_note_no_untracked_factors` | PASS | 5/5 | None |
