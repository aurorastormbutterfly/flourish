"""create check_ins table

Revision ID: 0003_create_check_ins_table
Revises: 0002_create_oauth_accounts_table
Create Date: 2026-12-06 16:02:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0003_create_check_ins_table"
down_revision: str | Sequence[str] | None = "0002_create_oauth_accounts_table"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    jsonb_type = sa.JSON().with_variant(postgresql.JSONB(), "postgresql")

    op.create_table(
        "check_ins",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column(
            "recorded_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column("episode_status", sa.String(length=32), nullable=False),
        sa.Column("pain_severity", sa.SmallInteger(), nullable=True),
        sa.Column("sleep_hours", sa.Numeric(precision=4, scale=2), nullable=True),
        sa.Column("cycle_day", sa.SmallInteger(), nullable=True),
        sa.Column("episode_details", jsonb_type, nullable=False),
        sa.Column("custom_fields", jsonb_type, nullable=False),
        sa.Column("raw_text", sa.Text(), nullable=True),
        sa.Column(
            "source",
            sa.String(length=32),
            server_default="manual",
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "pain_severity IS NULL OR (pain_severity >= 1 AND pain_severity <= 10)",
            name="ck_check_ins_pain_severity_range",
        ),
        sa.CheckConstraint(
            "sleep_hours IS NULL OR (sleep_hours >= 0 AND sleep_hours <= 24)",
            name="ck_check_ins_sleep_hours_range",
        ),
        sa.CheckConstraint(
            "cycle_day IS NULL OR (cycle_day >= 1 AND cycle_day <= 40)",
            name="ck_check_ins_cycle_day_range",
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_check_ins_user_id", "check_ins", ["user_id"])
    op.create_index("ix_check_ins_recorded_at", "check_ins", ["recorded_at"])
    op.create_index(
        "ix_check_ins_user_recorded",
        "check_ins",
        ["user_id", "recorded_at"],
    )


def downgrade() -> None:
    op.drop_index("ix_check_ins_user_recorded", table_name="check_ins")
    op.drop_index("ix_check_ins_recorded_at", table_name="check_ins")
    op.drop_index("ix_check_ins_user_id", table_name="check_ins")
    op.drop_table("check_ins")
