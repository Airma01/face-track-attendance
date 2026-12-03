"""
Pydantic schemas for Admin (Stage 2 will flesh these out).
"""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, ConfigDict


class AdminBase(BaseModel):
    full_name: str
    username: str
    email: EmailStr


class AdminCreate(AdminBase):
    password: str


class AdminRead(AdminBase):
    id: int
    is_active: bool
    created_at: datetime
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
