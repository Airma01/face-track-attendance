"""add attendance sessions and link existing attendance records

Revision ID: a91d4f2c6e10
Revises: 71819c467bf5
Create Date: 2026-12-05 09:12:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "a91d4f2c6e10"
down_revision: Union[str, None] = "71819c467bf5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "attendance_sessions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("course_name", sa.String(length=150), nullable=True),
        sa.Column("department", sa.String(length=100), nullable=True),
        sa.Column("session_date", sa.Date(), nullable=False),
        sa.Column("start_time", sa.Time(), nullable=True),
        sa.Column("end_time", sa.Time(), nullable=True),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_by", sa.Integer(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ["created_by"], ["admins.id"], ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_attendance_sessions_id", "attendance_sessions", ["id"])
    op.create_index(
        "ix_attendance_sessions_department", "attendance_sessions", ["department"]
    )
    op.create_index(
        "ix_attendance_sessions_session_date",
        "attendance_sessions",
        ["session_date"],
    )
    op.create_index(
        "ix_attendance_sessions_status", "attendance_sessions", ["status"]
    )

    op.add_column(
        "attendances", sa.Column("session_id", sa.Integer(), nullable=True)
    )
    op.add_column(
        "attendances",
        sa.Column("recognition_similarity", sa.Float(), nullable=True),
    )
    op.add_column(
        "attendances",
        sa.Column("recognition_method", sa.String(length=50), nullable=True),
    )

    op.execute(
        sa.text(
            """
            INSERT INTO attendance_sessions (title, session_date, status)
            SELECT 'Legacy attendance - ' || attendance_date::text,
                   attendance_date,
                   'completed'
            FROM attendances
            GROUP BY attendance_date
            """
        )
    )
    op.execute(
        sa.text(
            """
            UPDATE attendances AS attendance
            SET session_id = session.id,
                recognition_method = 'face'
            FROM attendance_sessions AS session
            WHERE session.title = 'Legacy attendance - ' || attendance.attendance_date::text
              AND session.session_date = attendance.attendance_date
            """
        )
    )

    op.alter_column("attendances", "session_id", nullable=False)
    op.alter_column("attendances", "recognition_method", nullable=False)
    op.drop_constraint(
        "uq_student_attendance_date", "attendances", type_="unique"
    )
    op.create_foreign_key(
        "fk_attendances_session_id_attendance_sessions",
        "attendances",
        "attendance_sessions",
        ["session_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_unique_constraint(
        "uq_attendance_session_student",
        "attendances",
        ["session_id", "student_id"],
    )
    op.create_index("ix_attendances_session_id", "attendances", ["session_id"])


def downgrade() -> None:
    op.drop_index("ix_attendances_session_id", table_name="attendances")
    op.drop_constraint(
        "uq_attendance_session_student", "attendances", type_="unique"
    )
    op.drop_constraint(
        "fk_attendances_session_id_attendance_sessions",
        "attendances",
        type_="foreignkey",
    )
    op.drop_column("attendances", "recognition_method")
    op.drop_column("attendances", "recognition_similarity")
    op.drop_column("attendances", "session_id")
    op.create_unique_constraint(
        "uq_student_attendance_date",
        "attendances",
        ["student_id", "attendance_date"],
    )

    op.drop_index("ix_attendance_sessions_status", table_name="attendance_sessions")
    op.drop_index(
        "ix_attendance_sessions_session_date", table_name="attendance_sessions"
    )
    op.drop_index(
        "ix_attendance_sessions_department", table_name="attendance_sessions"
    )
    op.drop_index("ix_attendance_sessions_id", table_name="attendance_sessions")
    op.drop_table("attendance_sessions")
