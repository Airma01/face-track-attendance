"""
Attendance models – Stage 6.

AttendanceSession: one class / lab / lecture activity.
Attendance: one record per student per session (duplicate-safe).
"""

from datetime import date, datetime, time
from typing import Optional, List, TYPE_CHECKING

from sqlalchemy import (
    String,
    Date,
    Time,
    DateTime,
    ForeignKey,
    UniqueConstraint,
    Text,
    Integer,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base

if TYPE_CHECKING:
    from app.models.student import Student
    from app.models.admin import Admin


class AttendanceSession(Base):
    """
    Represents a single attendance-taking activity
    (e.g. a lecture, lab, or exam session).
    """

    __tablename__ = "attendance_sessions"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    course_name: Mapped[Optional[str]] = mapped_column(String(150), nullable=True)
    department: Mapped[Optional[str]] = mapped_column(String(100), nullable=True, index=True)
    session_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    start_time: Mapped[Optional[time]] = mapped_column(Time, nullable=True)
    end_time: Mapped[Optional[time]] = mapped_column(Time, nullable=True)
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="scheduled",
        index=True,
    )  # scheduled | active | completed | cancelled
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_by: Mapped[Optional[int]] = mapped_column(
        ForeignKey("admins.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), onupdate=func.now(), nullable=True
    )

    records: Mapped[List["Attendance"]] = relationship(
        "Attendance",
        back_populates="session",
        cascade="all, delete-orphan",
    )
    creator: Mapped[Optional["Admin"]] = relationship("Admin")

    def __repr__(self) -> str:
        return (
            f"<AttendanceSession(id={self.id}, title={self.title!r}, "
            f"status={self.status}, date={self.session_date})>"
        )


class Attendance(Base):
    """
    One attendance record per student per session.
    Unique constraint prevents duplicate check-ins.
    """

    __tablename__ = "attendances"
    __table_args__ = (
        UniqueConstraint(
            "session_id",
            "student_id",
            name="uq_attendance_session_student",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("attendance_sessions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    student_id: Mapped[int] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    attendance_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    check_in_time: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="present"
    )  # present | late | absent
    recognition_similarity: Mapped[Optional[float]] = mapped_column(nullable=True)
    recognition_method: Mapped[str] = mapped_column(
        String(50), nullable=False, default="face"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    session: Mapped["AttendanceSession"] = relationship(
        "AttendanceSession",
        back_populates="records",
    )
    student: Mapped["Student"] = relationship(
        "Student",
        back_populates="attendances",
    )

    def __repr__(self) -> str:
        return (
            f"<Attendance(id={self.id}, session_id={self.session_id}, "
            f"student_id={self.student_id}, status={self.status})>"
        )