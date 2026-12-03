"""
Attendance model – one record per student per day.
Unique constraint prevents duplicate attendance for the same date.
"""

from datetime import date, datetime, time
from typing import Optional, TYPE_CHECKING

from sqlalchemy import (
    String,
    Date,
    Time,
    DateTime,
    ForeignKey,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base

if TYPE_CHECKING:
    from app.models.student import Student


class Attendance(Base):
    __tablename__ = "attendances"
    __table_args__ = (
        UniqueConstraint("student_id", "attendance_date", name="uq_student_attendance_date"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    student_id: Mapped[int] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    attendance_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    check_in_time: Mapped[Optional[time]] = mapped_column(Time, nullable=True)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="present"
    )  # present / late / absent (future use)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    # Relationship
    student: Mapped["Student"] = relationship(
        "Student",
        back_populates="attendances",
    )

    def __repr__(self) -> str:
        return (
            f"<Attendance(id={self.id}, student_id={self.student_id}, "
            f"date={self.attendance_date}, status={self.status})>"
        )
