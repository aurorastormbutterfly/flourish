from dataclasses import dataclass
from typing import Any

from app.ai.base import LLMProviderProtocol
from app.schemas.checkin import EpisodeStatus
from app.schemas.extraction import (
    CheckInExtractionResponse,
    DailyHabitExtractionFields,
    EpisodeExtractionFields,
    FreeTextLLMOutput,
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
    "unmentioned fields as null or empty lists.\n"
    "3. Never guess or invent facts that are not in the note.\n"
    "4. Only use suggested_fields for extra triggers or factors that have NO "
    "matching top-level field (such as caffeine or weather). Never duplicate "
    "standard fields in suggested_fields, and never emit 'null' as a value."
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


def _extract_episode_fields(extracted: EpisodeExtractionFields) -> MappedEpisode:
    if extracted.episode_status == "migraine":
        details = _omit_none(
            {
                "with_aura": extracted.with_aura,
                "nausea": extracted.nausea,
                "vomiting": extracted.vomiting,
                "duration_hours": extracted.duration_hours,
                "duration_pre_meds_hours": extracted.duration_pre_meds_hours,
                "duration_post_meds_hours": extracted.duration_post_meds_hours,
            }
        )
        if extracted.medications:
            details["medication_taken"] = True
            details["medications"] = [
                entry.model_dump(exclude_none=True) for entry in extracted.medications
            ]
        if extracted.other_symptoms:
            details["other_symptoms"] = extracted.other_symptoms
        return MappedEpisode(
            episode_status="migraine",
            pain_severity=extracted.pain_severity,
            episode_details=details,
        )

    if extracted.episode_status == "headache":
        details = _omit_none(
            {
                "intensity": extracted.headache_intensity,
                "duration_hours": extracted.duration_hours,
                "duration_pre_meds_hours": extracted.duration_pre_meds_hours,
                "duration_post_meds_hours": extracted.duration_post_meds_hours,
            }
        )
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
        episode_status=extracted.episode_status,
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
            "water_litres": extracted.water_litres,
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
        sleep_hours=extracted.sleep_hours,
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
        suggested_fields=extracted.suggested_fields,
    )
