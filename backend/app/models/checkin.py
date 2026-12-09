from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any
from uuid import UUID, uuid4

from sqlalchemy import (
    JSON,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    SmallInteger,
    String,
    Text,
    Uuid,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.user import User

JSONBType = JSON().with_variant(JSONB(), "postgresql")


def _utc_now() -> datetime:
    return datetime.now(UTC)


class CheckIn(Base):
    __tablename__ = "check_ins"
    __table_args__ = (
        CheckConstraint(
            "pain_severity IS NULL OR (pain_severity >= 1 AND pain_severity <= 10)",
            name="ck_check_ins_pain_severity_range",
        ),
        CheckConstraint(
            "sleep_hours IS NULL OR (sleep_hours >= 0 AND sleep_hours <= 24)",
            name="ck_check_ins_sleep_hours_range",
        ),
        CheckConstraint(
            "cycle_day IS NULL OR (cycle_day >= 1 AND cycle_day <= 40)",
            name="ck_check_ins_cycle_day_range",
        ),
        Index("ix_check_ins_user_recorded", "user_id", "recorded_at"),
    )

    id: Mapped[UUID] = mapped_column(Uuid, primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(
        Uuid,
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    recorded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        index=True,
        nullable=False,
        default=_utc_now,
        server_default=func.now(),
    )
    episode_status: Mapped[str | None] = mapped_column(String(32), nullable=True)
    pain_severity: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)
    sleep_hours: Mapped[float | None] = mapped_column(
        Numeric(4, 2, asdecimal=False),
        nullable=True,
    )
    cycle_day: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)
    episode_details: Mapped[dict[str, Any]] = mapped_column(
        JSONBType,
        nullable=False,
        default=dict,
    )
    custom_fields: Mapped[dict[str, Any]] = mapped_column(
        JSONBType,
        nullable=False,
        default=dict,
    )
    raw_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    source: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="manual",
        server_default="manual",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utc_now,
        server_default=func.now(),
    )

    user: Mapped["User"] = relationship(back_populates="check_ins")
