from typing import Any

from app.models.checkin import CheckIn
from app.schemas.checkin import CheckInCreate, FieldConflict

FIELD_LABELS: dict[str, str] = {
    "episode_status": "Head status",
    "pain_severity": "Pain severity",
    "intensity": "Headache intensity",
    "with_aura": "With aura",
    "nausea": "Nausea",
    "vomiting": "Vomiting",
    "medication_taken": "Medication taken",
    "medications": "Medications",
    "duration_hours": "Episode duration (hours)",
    "duration_pre_meds_hours": "Duration before meds (hours)",
    "duration_post_meds_hours": "Duration after meds (hours)",
    "other_symptoms": "Other symptoms",
    "sleep_hours": "Sleep (hours)",
    "cycle_day": "Cycle day",
    "bedtime": "Bedtime (approx.)",
    "sleep_quality": "Sleep quality",
    "woke_in_night": "Woke up in the night",
    "night_wakeups": "Approx. times woken",
    "water_litres": "Water / fluids (litres)",
    "exercise_aerobic_mins": "Aerobic / cardio (mins)",
    "exercise_anaerobic_mins": "Anaerobic / strength & stretching (mins)",
    "exercise_intensity": "Exercise intensity",
    "day_type": "Day type",
    "stress_level": "Stress level",
}

TOP_LEVEL_CONFLICT_FIELDS: tuple[str, ...] = (
    "episode_status",
    "pain_severity",
    "sleep_hours",
    "cycle_day",
)

# Custom fields handled by dedicated merge rules rather than conflict prompts.
NON_CONFLICTING_CUSTOM_FIELDS: frozenset[str] = frozenset(
    {"meals", "meals_count", "untracked_factors"}
)


class CheckInConflictError(Exception):
    """Raised when a same-day check-in submission conflicts with existing values."""

    def __init__(self, conflicts: list[FieldConflict]) -> None:
        super().__init__("Conflicting values found for this day")
        self.conflicts = conflicts


def _label_for_field(field_name: str) -> str:
    return FIELD_LABELS.get(field_name, field_name.replace("_", " ").capitalize())


def _detect_top_level_field_conflicts(
    existing: CheckIn,
    payload: CheckInCreate,
) -> list[FieldConflict]:
    conflicts: list[FieldConflict] = []
    for field_name in TOP_LEVEL_CONFLICT_FIELDS:
        existing_value = getattr(existing, field_name)
        incoming_value = getattr(payload, field_name)
        if (
            incoming_value is not None
            and existing_value is not None
            and existing_value != incoming_value
        ):
            conflicts.append(
                FieldConflict(
                    field=field_name,
                    label=_label_for_field(field_name),
                    existing_value=existing_value,
                    incoming_value=incoming_value,
                )
            )
    return conflicts


def _detect_dict_conflicts(
    existing_values: dict[str, Any],
    incoming_values: dict[str, Any],
    *,
    ignored_keys: frozenset[str] = frozenset(),
) -> list[FieldConflict]:
    conflicts: list[FieldConflict] = []
    for field_name, incoming_value in incoming_values.items():
        if field_name in ignored_keys:
            continue
        existing_value = existing_values.get(field_name)
        if (
            existing_value is not None
            and incoming_value is not None
            and existing_value != incoming_value
        ):
            conflicts.append(
                FieldConflict(
                    field=field_name,
                    label=_label_for_field(field_name),
                    existing_value=existing_value,
                    incoming_value=incoming_value,
                )
            )
    return conflicts


def _detect_episode_detail_conflicts(
    existing: CheckIn,
    payload: CheckInCreate,
) -> list[FieldConflict]:
    if payload.episode_status is None:
        return []
    if existing.episode_status != payload.episode_status:
        return []
    return _detect_dict_conflicts(
        existing.episode_details or {},
        payload.episode_details,
    )


def detect_merge_conflicts(
    existing: CheckIn,
    payload: CheckInCreate,
) -> list[FieldConflict]:
    conflicts = _detect_top_level_field_conflicts(existing, payload)
    conflicts.extend(_detect_episode_detail_conflicts(existing, payload))
    conflicts.extend(
        _detect_dict_conflicts(
            existing.custom_fields or {},
            payload.custom_fields,
            ignored_keys=NON_CONFLICTING_CUSTOM_FIELDS,
        )
    )
    return conflicts


def merge_episode_details(
    existing_status: str | None,
    existing_details: dict[str, Any],
    incoming_status: str,
    incoming_details: dict[str, Any],
) -> dict[str, Any]:
    if incoming_status == "crystal_clear":
        return {}
    if existing_status != incoming_status:
        return dict(incoming_details)

    merged = dict(existing_details)
    for field_name, value in incoming_details.items():
        merged[field_name] = value
    return merged


def merge_custom_fields(
    existing_custom: dict[str, Any],
    incoming_custom: dict[str, Any],
    meals_mode: str,
) -> dict[str, Any]:
    merged = dict(existing_custom)

    for field_name, value in incoming_custom.items():
        if field_name in NON_CONFLICTING_CUSTOM_FIELDS:
            continue
        merged[field_name] = value

    if "meals" in incoming_custom:
        incoming_meals = incoming_custom["meals"]
        existing_meals = existing_custom.get("meals")
        if (
            meals_mode == "append"
            and isinstance(existing_meals, list)
            and isinstance(incoming_meals, list)
        ):
            combined_meals = [*existing_meals, *incoming_meals]
            merged["meals"] = combined_meals
            merged["meals_count"] = len(combined_meals)
        elif isinstance(incoming_meals, list):
            merged["meals"] = list(incoming_meals)
            merged["meals_count"] = len(incoming_meals)
        else:
            merged["meals"] = incoming_meals

    if "untracked_factors" in incoming_custom:
        incoming_factors = incoming_custom["untracked_factors"]
        existing_factors = existing_custom.get("untracked_factors")
        if isinstance(existing_factors, list) and isinstance(incoming_factors, list):
            merged["untracked_factors"] = [*existing_factors, *incoming_factors]
        elif isinstance(incoming_factors, list):
            merged["untracked_factors"] = list(incoming_factors)
        else:
            merged["untracked_factors"] = incoming_factors

    return merged
