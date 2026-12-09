from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from uuid import UUID

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.models.checkin import CheckIn
from app.schemas.checkin import MAX_CYCLE_DAY, CheckInCreate
from app.services.checkin_merge import (
    CheckInConflictError,
    detect_merge_conflicts,
    merge_custom_fields,
)


def _ensure_utc(timestamp: datetime) -> datetime:
    if timestamp.tzinfo is None:
        return timestamp.replace(tzinfo=UTC)
    return timestamp.astimezone(UTC)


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
        existing.custom_fields = merge_custom_fields(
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
