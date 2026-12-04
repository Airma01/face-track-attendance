"""
Pydantic schemas package.
"""

from app.schemas.admin import AdminCreate, AdminRead
from app.schemas.auth import Token, TokenData, AdminLogin, AdminRegister
from app.schemas.student import StudentCreate, StudentRead
from app.schemas.attendance import AttendanceCreate, AttendanceRead

__all__ = [
    "AdminCreate",
    "AdminRead",
    "Token",
    "TokenData",
    "AdminLogin",
    "AdminRegister",
    "StudentCreate",
    "StudentRead",
    "AttendanceCreate",
    "AttendanceRead",
]