from datetime import UTC, datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.models.checkin import CheckIn
from app.schemas.checkin import MAX_CYCLE_DAY, CheckInCreate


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


def create_checkin(
    db: Session,
    user_id: UUID,
    payload: CheckInCreate,
    *,
    source: str = "manual",
) -> CheckIn:
    recorded_at = (
        _ensure_utc(payload.recorded_at)
        if payload.recorded_at is not None
        else datetime.now(UTC)
    )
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
        raw_text=payload.raw_text,
        source=source,
    )
    db.add(checkin)
    db.commit()
    db.refresh(checkin)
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
