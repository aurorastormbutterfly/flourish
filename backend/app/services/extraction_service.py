from dataclasses import dataclass
from typing import Any

from app.ai.base import LLMProviderProtocol
from app.schemas.checkin import EpisodeStatus
from app.schemas.extraction import (
    CheckInExtractionResponse,
    DailyHabitExtractionFields,
    EpisodeExtractionFields,
    FreeTextLLMOutput,
    UntrackedFactor,
)

PLACEHOLDER_VALUES: frozenset[str] = frozenset(
    {
        "",
        "none",
        "null",
        "n/a",
        "na",
        "nil",
        "unknown",
        "not mentioned",
        "not stated",
    }
)

EXTRACTION_SYSTEM_PROMPT = (
    "You extract structured migraine and daily wellbeing data from a user's "
    "free-text note into the exact top-level fields of the JSON Schema.\n"
    "Rules:\n"
    "1. Always populate the matching top-level fields directly (episode_status, "
    "pain_severity, with_aura, nausea, vomiting, medications, sleep_hours, "
    "water_litres, meals, stress_level, day_type, cycle_day, etc.).\n"
    "2. Capture explicit negations as false (for example 'didn't have an aura' -> "
    "with_aura: false, 'wasn't sick' -> vomiting: false). Leave genuinely "
    "unmentioned fields as null, {}, or []. Never emit placeholder strings like "
    "'None', 'null', or 'N/A'.\n"
    "3. Do not invent symptoms, medications, or events that are not mentioned in "
    "the note, and only put real physical symptoms in other_symptoms. However, "
    "when the note clearly describes a scale or level in words (such as 'really "
    "painful' for pain_severity or 'awful sleep' for sleep_quality), make a "
    "sensible estimate for the user to confirm or adjust during review.\n"
    "4. Only add an item to untracked_factors when the note mentions a potentially "
    "clinically significant migraine trigger, protective habit, or symptom that has "
    "NO matching standard field above (such as caffeine, weather changes, or "
    "bright lighting). It is completely fine and expected to leave "
    "untracked_factors as [] on most notes.\n"
    "5. Notes may come from voice dictation and contain minor speech-to-text "
    "typos (for example 'add migraine' for 'bad migraine' or 'so much trip tan' "
    "for 'Sumatriptan'). Interpret clear phonetic slips sensibly.\n"
    "6. Always convert durations given in minutes into decimal hours for *_hours "
    "fields (for example 15 minutes -> 0.25, 30 minutes -> 0.5, 45 minutes -> 0.75)."
)


@dataclass(frozen=True)
class MappedEpisode:
    episode_status: EpisodeStatus | None
    pain_severity: int | None
    episode_details: dict[str, Any]


@dataclass(frozen=True)
class MappedDailyHabits:
    sleep_hours: float | None
    cycle_day: int | None
    custom_fields: dict[str, Any]


def _omit_none(values: dict[str, Any]) -> dict[str, Any]:
    cleaned: dict[str, Any] = {}
    for field_name, value in values.items():
        if value is not None:
            cleaned[field_name] = value
    return cleaned


def _is_placeholder(value: str) -> bool:
    return value.strip().lower() in PLACEHOLDER_VALUES


def _clean_other_symptoms(raw_symptoms: dict[str, str]) -> dict[str, str]:
    # Small models sometimes emit {"description": "None"} instead of {}.
    cleaned: dict[str, str] = {}
    for symptom_name, description in raw_symptoms.items():
        if _is_placeholder(symptom_name) or _is_placeholder(description):
            continue
        cleaned[symptom_name.strip()] = description.strip()
    return cleaned


def _clean_untracked_factors(
    raw_factors: list[UntrackedFactor],
) -> list[UntrackedFactor]:
    return [
        factor
        for factor in raw_factors
        if not _is_placeholder(factor.name) and not _is_placeholder(factor.value)
    ]


def _resolve_episode_status(
    extracted: EpisodeExtractionFields,
) -> EpisodeStatus | None:
    if extracted.episode_status is not None:
        return extracted.episode_status

    has_migraine_indicators = (
        extracted.pain_severity is not None
        or extracted.with_aura is not None
        or extracted.nausea is True
        or extracted.vomiting is True
        or any(entry.category == "triptan" for entry in extracted.medications)
    )
    if has_migraine_indicators:
        return "migraine"
    if extracted.headache_intensity is not None:
        return "headache"
    return None


def _round_optional(value: float | None) -> float | None:
    if value is None:
        return None
    return round(value, 2)


def _build_duration_fields(extracted: EpisodeExtractionFields) -> dict[str, Any]:
    has_split_durations = (
        extracted.duration_pre_meds_hours is not None
        or extracted.duration_post_meds_hours is not None
    )
    if has_split_durations:
        return _omit_none(
            {
                "duration_pre_meds_hours": _round_optional(
                    extracted.duration_pre_meds_hours
                ),
                "duration_post_meds_hours": _round_optional(
                    extracted.duration_post_meds_hours
                ),
            }
        )
    return _omit_none({"duration_hours": _round_optional(extracted.duration_hours)})


def _extract_episode_fields(extracted: EpisodeExtractionFields) -> MappedEpisode:
    episode_status = _resolve_episode_status(extracted)

    if episode_status == "migraine":
        details = _omit_none(
            {
                "with_aura": extracted.with_aura,
                "nausea": extracted.nausea,
                "vomiting": extracted.vomiting,
            }
        )
        details.update(_build_duration_fields(extracted))
        if extracted.medications:
            details["medication_taken"] = True
            details["medications"] = [
                entry.model_dump(exclude_none=True) for entry in extracted.medications
            ]
        cleaned_other_symptoms = _clean_other_symptoms(extracted.other_symptoms)
        if cleaned_other_symptoms:
            details["other_symptoms"] = cleaned_other_symptoms
        return MappedEpisode(
            episode_status="migraine",
            pain_severity=extracted.pain_severity,
            episode_details=details,
        )

    if episode_status == "headache":
        details = _omit_none({"intensity": extracted.headache_intensity})
        details.update(_build_duration_fields(extracted))
        # Flourish clinical rule: triptans are only valid for migraines,
        # so filter them out if the AI mistakenly included one on a headache.
        allowed_meds = [
            entry.model_dump(exclude_none=True)
            for entry in extracted.medications
            if entry.category != "triptan"
        ]
        if allowed_meds:
            details["medication_taken"] = True
            details["medications"] = allowed_meds
        return MappedEpisode(
            episode_status="headache",
            pain_severity=None,
            episode_details=details,
        )

    # On crystal_clear days or notes with no head status, drop pain_severity
    # and keep episode_details empty.
    return MappedEpisode(
        episode_status=episode_status,
        pain_severity=None,
        episode_details={},
    )


def _extract_daily_habit_fields(
    extracted: DailyHabitExtractionFields,
) -> MappedDailyHabits:
    custom_fields = _omit_none(
        {
            "bedtime": extracted.bedtime,
            "sleep_quality": extracted.sleep_quality,
            "woke_in_night": extracted.woke_in_night,
            "night_wakeups": extracted.night_wakeups,
            "water_litres": _round_optional(extracted.water_litres),
            "exercise_aerobic_mins": extracted.exercise_aerobic_mins,
            "exercise_anaerobic_mins": extracted.exercise_anaerobic_mins,
            "exercise_intensity": extracted.exercise_intensity,
            "day_type": extracted.day_type,
            "stress_level": extracted.stress_level,
        }
    )

    if extracted.meals:
        custom_fields["meals"] = [
            meal.model_dump(exclude_none=True) for meal in extracted.meals
        ]
        custom_fields["meals_count"] = len(extracted.meals)

    return MappedDailyHabits(
        sleep_hours=_round_optional(extracted.sleep_hours),
        cycle_day=extracted.cycle_day,
        custom_fields=custom_fields,
    )


def extract_checkin_from_text(
    raw_text: str,
    llm_provider: LLMProviderProtocol,
) -> CheckInExtractionResponse:
    extracted = llm_provider.generate_structured(
        system_prompt=EXTRACTION_SYSTEM_PROMPT,
        user_prompt=raw_text,
        response_model=FreeTextLLMOutput,
    )
    episode = _extract_episode_fields(extracted)
    habits = _extract_daily_habit_fields(extracted)

    return CheckInExtractionResponse(
        raw_text=raw_text,
        episode_status=episode.episode_status,
        pain_severity=episode.pain_severity,
        episode_details=episode.episode_details,
        sleep_hours=habits.sleep_hours,
        cycle_day=habits.cycle_day,
        custom_fields=habits.custom_fields,
        untracked_factors=_clean_untracked_factors(extracted.untracked_factors),
    )
