"""allow nullable episode_status on check_ins

Revision ID: 0004_nullable_episode_status
Revises: 0003_create_check_ins_table
Create Date: 2026-12-06 16:45:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0004_nullable_episode_status"
down_revision: str | Sequence[str] | None = "0003_create_check_ins_table"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("check_ins") as batch_op:
        batch_op.alter_column(
            "episode_status",
            existing_type=sa.String(length=32),
            nullable=True,
        )


def downgrade() -> None:
    op.execute(
        "UPDATE check_ins SET episode_status = 'crystal_clear' WHERE episode_status IS NULL"
    )
    with op.batch_alter_table("check_ins") as batch_op:
        batch_op.alter_column(
            "episode_status",
            existing_type=sa.String(length=32),
            nullable=False,
        )
