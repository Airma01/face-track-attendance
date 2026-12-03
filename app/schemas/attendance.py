"""
Pydantic schemas for Attendance (Stage 3 will flesh these out).
"""

from datetime import date, time, datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict


class AttendanceBase(BaseModel):
    student_id: int
    attendance_date: date
    check_in_time: Optional[time] = None
    status: str = "present"


class AttendanceCreate(AttendanceBase):
    pass


class AttendanceRead(AttendanceBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
