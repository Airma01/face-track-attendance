"""
Pydantic schemas for Student (Stage 2 will flesh these out).
"""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, ConfigDict


class StudentBase(BaseModel):
    student_id: str
    first_name: str
    last_name: str
    email: Optional[EmailStr] = None
    department: str
    year_of_study: int


class StudentCreate(StudentBase):
    pass


class StudentRead(StudentBase):
    id: int
    is_active: bool
    created_at: datetime
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
