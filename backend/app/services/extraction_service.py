from typing import Any

from app.ai.base import LLMProviderProtocol
from app.schemas.extraction import (
    BrainDumpLLMOutput,
    CheckInExtractionResponse,
)

EXTRACTION_SYSTEM_PROMPT = (
    "You extract structured migraine and daily wellbeing data from a user's "
    "free-text note. Only extract facts explicitly stated in the note, leave "
    "unmentioned fields as null or empty lists, and never invent values. "
    "Put notable extra triggers or symptoms that do not fit a standard field "
    "into suggested_fields."
)


def _omit_none(values: dict[str, Any]) -> dict[str, Any]:
    cleaned: dict[str, Any] = {}
    for field_name, value in values.items():
        if value is not None:
            cleaned[field_name] = value
    return cleaned


def _build_episode_details(extracted: BrainDumpLLMOutput) -> dict[str, Any]:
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
            # model_dump(exclude_none=True) converts each Pydantic MedicationEntry
            # into a plain dict and leaves out unset optional keys (like dose).
            details["medications"] = [
                entry.model_dump(exclude_none=True) for entry in extracted.medications
            ]
        if extracted.other_symptoms:
            details["other_symptoms"] = extracted.other_symptoms
        return details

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
        return details

    # On crystal_clear days or notes with no head status, episode_details stays empty.
    return {}


def _build_custom_fields(extracted: BrainDumpLLMOutput) -> dict[str, Any]:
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

    return custom_fields


def extract_checkin_from_text(
    raw_text: str,
    llm_provider: LLMProviderProtocol,
) -> CheckInExtractionResponse:
    extracted = llm_provider.generate_structured(
        system_prompt=EXTRACTION_SYSTEM_PROMPT,
        user_prompt=raw_text,
        response_model=BrainDumpLLMOutput,
    )

    # Only migraines carry a 1-10 pain_severity score; drop it on headaches or clear days.
    pain_severity = (
        extracted.pain_severity if extracted.episode_status == "migraine" else None
    )

    return CheckInExtractionResponse(
        raw_text=raw_text,
        episode_status=extracted.episode_status,
        pain_severity=pain_severity,
        episode_details=_build_episode_details(extracted),
        sleep_hours=extracted.sleep_hours,
        cycle_day=extracted.cycle_day,
        custom_fields=_build_custom_fields(extracted),
        suggested_fields=extracted.suggested_fields,
    )
