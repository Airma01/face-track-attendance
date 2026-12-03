"""
Pydantic schemas package.
"""

from app.schemas.admin import AdminCreate, AdminRead
from app.schemas.student import StudentCreate, StudentRead
from app.schemas.attendance import AttendanceCreate, AttendanceRead

__all__ = [
    "AdminCreate",
    "AdminRead",
    "StudentCreate",
    "StudentRead",
    "AttendanceCreate",
    "AttendanceRead",
]
