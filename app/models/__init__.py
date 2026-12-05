"""
Import all models here so that Alembic and SQLAlchemy metadata can discover them.
"""

from app.models.admin import Admin
from app.models.student import Student
from app.models.face_embedding import FaceEmbedding
from app.models.attendance import Attendance, AttendanceSession

__all__ = ["Admin", "Student", "FaceEmbedding", "Attendance", "AttendanceSession"]