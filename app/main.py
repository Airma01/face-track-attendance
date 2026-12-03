"""
FastAPI application entry point.
Stage 1: root + health endpoints only.
Routers will be registered in later stages.
"""

from fastapi import FastAPI, status
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.database.connection import check_database_connection
from app.database.connection import engine
from app.database.base import Base

# Import all models so SQLAlchemy knows about them
from app.models.admin import Admin
from app.models.student import Student
from app.models.attendance import Attendance
from app.models.face_embedding import FaceEmbedding

# Create tables
Base.metadata.create_all(bind=engine)
app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Face recognition based student attendance management system (Admin-managed).",
    debug=settings.DEBUG,
)


@app.get("/", tags=["Root"])
def root():
    """Simple welcome endpoint."""
    return {
        "message": f"Welcome to {settings.APP_NAME}",
        "version": settings.APP_VERSION,
        "status": "running",
    }


@app.get("/health", tags=["Health"])
def health():
    """
    Health check that also verifies database connectivity.
    Returns 200 when DB is reachable, 503 otherwise.
    """
    db_ok = check_database_connection()
    payload = {
        "status": "healthy" if db_ok else "unhealthy",
        "application": settings.APP_NAME,
        "database": "connected" if db_ok else "disconnected",
    }
    if not db_ok:
        return JSONResponse(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, content=payload)
    return payload


# Future stages will add:
# from app.routers import auth, students, faces, attendance
# app.include_router(auth.router)
# app.include_router(students.router)
# ...
