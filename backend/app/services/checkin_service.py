from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.models.checkin import CheckIn
from app.schemas.checkin import MAX_CYCLE_DAY, CheckInCreate, FieldConflict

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


def _ensure_utc(timestamp: datetime) -> datetime:
    if timestamp.tzinfo is None:
        return timestamp.replace(tzinfo=UTC)
    return timestamp.astimezone(UTC)


def _label_for_field(field_name: str) -> str:
    return FIELD_LABELS.get(field_name, field_name.replace("_", " ").capitalize())


def _normalise_numeric(value: Any) -> Any:
    if isinstance(value, Decimal):
        return float(value)
    return value


def calculate_suggested_cycle_day(
    last_cycle_day: int,
    last_recorded_at: datetime,
    reference_time: datetime,
) -> int | None:
    days_elapsed = (
        _ensure_utc(reference_time).date() - _ensure_utc(last_recorded_at).date()
    ).days
    if days_elapsed < 0:
        return last_cycle_day
    projected_day = last_cycle_day + days_elapsed
    if projected_day > MAX_CYCLE_DAY:
        return None
    return projected_day


def find_checkin_for_date(
    db: Session,
    user_id: UUID,
    target_date: date,
) -> CheckIn | None:
    day_start = datetime.combine(target_date, time.min, tzinfo=UTC)
    next_day_start = day_start + timedelta(days=1)

    statement = (
        select(CheckIn)
        .where(
            CheckIn.user_id == user_id,
            CheckIn.recorded_at >= day_start,
            CheckIn.recorded_at < next_day_start,
        )
        .order_by(desc(CheckIn.recorded_at), desc(CheckIn.created_at))
        .limit(1)
    )
    return db.scalar(statement)


def detect_merge_conflicts(
    existing: CheckIn,
    payload: CheckInCreate,
) -> list[FieldConflict]:
    conflicts: list[FieldConflict] = []

    scalar_checks: list[tuple[str, Any, Any]] = [
        ("episode_status", existing.episode_status, payload.episode_status),
        ("pain_severity", existing.pain_severity, payload.pain_severity),
        (
            "sleep_hours",
            _normalise_numeric(existing.sleep_hours),
            payload.sleep_hours,
        ),
        ("cycle_day", existing.cycle_day, payload.cycle_day),
    ]

    for field_name, existing_value, incoming_value in scalar_checks:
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

    existing_custom = existing.custom_fields or {}
    for key, incoming_value in payload.custom_fields.items():
        if key in NON_CONFLICTING_CUSTOM_FIELDS:
            continue
        if (
            key in existing_custom
            and existing_custom[key] is not None
            and incoming_value is not None
            and existing_custom[key] != incoming_value
        ):
            conflicts.append(
                FieldConflict(
                    field=key,
                    label=_label_for_field(key),
                    existing_value=existing_custom[key],
                    incoming_value=incoming_value,
                )
            )

    return conflicts


def _merge_custom_fields(
    existing_custom: dict[str, Any],
    incoming_custom: dict[str, Any],
    meals_mode: str,
) -> dict[str, Any]:
    merged = dict(existing_custom)

    for key, value in incoming_custom.items():
        if key in NON_CONFLICTING_CUSTOM_FIELDS:
            continue
        merged[key] = value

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


def _apply_merge_to_existing(
    db: Session,
    existing: CheckIn,
    payload: CheckInCreate,
) -> CheckIn:
    if payload.episode_status is not None:
        existing.episode_status = payload.episode_status
        if payload.episode_status == "migraine":
            existing.pain_severity = payload.pain_severity
            existing.episode_details = dict(payload.episode_details)
        elif payload.episode_status == "headache":
            existing.pain_severity = None
            existing.episode_details = dict(payload.episode_details)
        else:
            existing.pain_severity = None
            existing.episode_details = {}

    if payload.sleep_hours is not None:
        existing.sleep_hours = Decimal(str(payload.sleep_hours))

    if payload.cycle_day is not None:
        existing.cycle_day = payload.cycle_day

    if payload.custom_fields:
        existing.custom_fields = _merge_custom_fields(
            existing.custom_fields or {},
            payload.custom_fields,
            payload.meals_mode,
        )

    if payload.raw_text and payload.raw_text.strip():
        cleaned_note = payload.raw_text.strip()
        existing.raw_text = (
            f"{existing.raw_text}\n\n{cleaned_note}"
            if existing.raw_text
            else cleaned_note
        )

    db.commit()
    db.refresh(existing)
    return existing


def save_checkin(
    db: Session,
    user_id: UUID,
    payload: CheckInCreate,
    *,
    source: str = "manual",
) -> tuple[CheckIn, bool]:
    recorded_at = (
        _ensure_utc(payload.recorded_at)
        if payload.recorded_at is not None
        else datetime.now(UTC)
    )

    existing_for_day = find_checkin_for_date(db, user_id, recorded_at.date())
    if existing_for_day is not None:
        conflicts = detect_merge_conflicts(existing_for_day, payload)
        if conflicts and payload.on_conflict == "ask":
            raise CheckInConflictError(conflicts)
        merged = _apply_merge_to_existing(db, existing_for_day, payload)
        return merged, False

    sleep_decimal = (
        Decimal(str(payload.sleep_hours))
        if payload.sleep_hours is not None
        else None
    )

    checkin = CheckIn(
        user_id=user_id,
        recorded_at=recorded_at,
        episode_status=payload.episode_status,
        pain_severity=payload.pain_severity,
        sleep_hours=sleep_decimal,
        cycle_day=payload.cycle_day,
        episode_details=payload.episode_details,
        custom_fields=payload.custom_fields,
        raw_text=payload.raw_text.strip() if payload.raw_text else None,
        source=source,
    )
    db.add(checkin)
    db.commit()
    db.refresh(checkin)
    return checkin, True


def create_checkin(
    db: Session,
    user_id: UUID,
    payload: CheckInCreate,
    *,
    source: str = "manual",
) -> CheckIn:
    checkin, _ = save_checkin(db, user_id, payload, source=source)
    return checkin


def list_checkins(
    db: Session,
    user_id: UUID,
    *,
    limit: int = 50,
) -> list[CheckIn]:
    statement = (
        select(CheckIn)
        .where(CheckIn.user_id == user_id)
        .order_by(desc(CheckIn.recorded_at), desc(CheckIn.created_at))
        .limit(limit)
    )
    return list(db.scalars(statement))


def get_suggested_cycle_day(
    db: Session,
    user_id: UUID,
    *,
    reference_time: datetime | None = None,
) -> int | None:
    latest_cycle_entry = db.scalar(
        select(CheckIn)
        .where(CheckIn.user_id == user_id, CheckIn.cycle_day.is_not(None))
        .order_by(desc(CheckIn.recorded_at), desc(CheckIn.created_at))
        .limit(1)
    )
    if latest_cycle_entry is None or latest_cycle_entry.cycle_day is None:
        return None

    return calculate_suggested_cycle_day(
        last_cycle_day=latest_cycle_entry.cycle_day,
        last_recorded_at=latest_cycle_entry.recorded_at,
        reference_time=reference_time or datetime.now(UTC),
    )


def delete_checkin(
    db: Session,
    user_id: UUID,
    checkin_id: UUID,
) -> bool:
    checkin = db.scalar(
        select(CheckIn).where(
            CheckIn.id == checkin_id,
            CheckIn.user_id == user_id,
        )
    )
    if checkin is None:
        return False

    db.delete(checkin)
    db.commit()
    return True
