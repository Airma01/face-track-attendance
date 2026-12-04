"""
Pydantic schemas for Student (Stage 3).
"""

from datetime import datetime
from typing import Optional, List

from pydantic import BaseModel, EmailStr, ConfigDict, Field, field_validator


class StudentBase(BaseModel):
    student_id: str = Field(..., min_length=3, max_length=50)
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(None, max_length=30)
    department: str = Field(..., min_length=2, max_length=100)
    year_of_study: int = Field(..., ge=1, le=10)
    gender: Optional[str] = Field(None, max_length=20)


class StudentCreate(StudentBase):
    pass


class StudentUpdate(BaseModel):
    """All fields optional for partial updates."""
    student_id: Optional[str] = Field(None, min_length=3, max_length=50)
    first_name: Optional[str] = Field(None, min_length=1, max_length=100)
    last_name: Optional[str] = Field(None, min_length=1, max_length=100)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(None, max_length=30)
    department: Optional[str] = Field(None, min_length=2, max_length=100)
    year_of_study: Optional[int] = Field(None, ge=1, le=10)
    gender: Optional[str] = Field(None, max_length=20)
    is_active: Optional[bool] = None


class StudentStatusUpdate(BaseModel):
    is_active: bool


class StudentRead(StudentBase):
    id: int
    is_active: bool
    created_at: datetime
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class StudentListResponse(BaseModel):
    total: int
    skip: int
    limit: int
    items: List[StudentRead]