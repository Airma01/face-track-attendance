"""make attendance check-in timestamps timezone-aware

Revision ID: b8c2e7a41d93
Revises: a91d4f2c6e10
Create Date: 2026-12-05 09:20:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "b8c2e7a41d93"
down_revision: Union[str, None] = "a91d4f2c6e10"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, None] = None


def upgrade() -> None:
    op.alter_column(
        "attendances",
        "check_in_time",
        existing_type=sa.Time(),
        type_=sa.DateTime(timezone=True),
        existing_nullable=True,
        postgresql_using="(attendance_date + check_in_time) AT TIME ZONE 'UTC'",
    )


def downgrade() -> None:
    op.alter_column(
        "attendances",
        "check_in_time",
        existing_type=sa.DateTime(timezone=True),
        type_=sa.Time(),
        existing_nullable=True,
        postgresql_using="check_in_time::time",
    )
