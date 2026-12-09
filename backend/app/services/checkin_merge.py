from decimal import Decimal
from typing import Any

from app.models.checkin import CheckIn
from app.schemas.checkin import CheckInCreate, FieldConflict

FIELD_LABELS: dict[str, str] = {
    "episode_status": "Head status",
    "pain_severity": "Pain severity",
    "episode_details": "Episode details",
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


def _normalise_numeric(value: Any) -> Any:
    if isinstance(value, Decimal):
        return float(value)
    return value


def _detect_top_level_field_conflicts(
    existing: CheckIn,
    payload: CheckInCreate,
) -> list[FieldConflict]:
    conflicts: list[FieldConflict] = []
    top_level_checks: list[tuple[str, Any, Any]] = [
        ("episode_status", existing.episode_status, payload.episode_status),
        ("pain_severity", existing.pain_severity, payload.pain_severity),
        (
            "sleep_hours",
            _normalise_numeric(existing.sleep_hours),
            payload.sleep_hours,
        ),
        ("cycle_day", existing.cycle_day, payload.cycle_day),
    ]

    for field_name, existing_value, incoming_value in top_level_checks:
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


def _detect_custom_field_conflicts(
    existing_custom: dict[str, Any],
    incoming_custom: dict[str, Any],
) -> list[FieldConflict]:
    conflicts: list[FieldConflict] = []
    for field_name, incoming_value in incoming_custom.items():
        if field_name in NON_CONFLICTING_CUSTOM_FIELDS:
            continue
        existing_value = existing_custom.get(field_name)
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


def detect_merge_conflicts(
    existing: CheckIn,
    payload: CheckInCreate,
) -> list[FieldConflict]:
    conflicts = _detect_top_level_field_conflicts(existing, payload)

    if (
        payload.episode_status is not None
        and existing.episode_status == payload.episode_status
        and existing.episode_details
        and payload.episode_details
        and existing.episode_details != payload.episode_details
    ):
        conflicts.append(
            FieldConflict(
                field="episode_details",
                label=_label_for_field("episode_details"),
                existing_value=existing.episode_details,
                incoming_value=payload.episode_details,
            )
        )

    conflicts.extend(
        _detect_custom_field_conflicts(
            existing.custom_fields or {},
            payload.custom_fields,
        )
    )
    return conflicts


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
