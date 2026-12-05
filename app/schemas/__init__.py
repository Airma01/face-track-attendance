"""
Pydantic schemas package.
"""

from app.schemas.admin import AdminCreate, AdminRead
from app.schemas.auth import Token, TokenData, AdminLogin, AdminRegister
from app.schemas.student import (
    StudentCreate,
    StudentUpdate,
    StudentRead,
    StudentStatusUpdate,
    StudentListResponse,
)
from app.schemas.attendance import (
    AttendanceSessionCreate,
    AttendanceSessionUpdate,
    AttendanceSessionStatusUpdate,
    AttendanceSessionRead,
    AttendanceSessionListResponse,
    AttendanceRecordRead,
    AttendanceRecordListResponse,
    AttendanceRecognizeResponse,
    AttendanceSummaryResponse,
)

__all__ = [
    "AdminCreate",
    "AdminRead",
    "Token",
    "TokenData",
    "AdminLogin",
    "AdminRegister",
    "StudentCreate",
    "StudentUpdate",
    "StudentRead",
    "StudentStatusUpdate",
    "StudentListResponse",
    "AttendanceSessionCreate",
    "AttendanceSessionUpdate",
    "AttendanceSessionStatusUpdate",
    "AttendanceSessionRead",
    "AttendanceSessionListResponse",
    "AttendanceRecordRead",
    "AttendanceRecordListResponse",
    "AttendanceRecognizeResponse",
    "AttendanceSummaryResponse",
]