"""
FastAPI application entry point.

Stage 1: root + health endpoints
Stage 2: Admin authentication
Stage 3: Student CRUD
Stage 4: Face registration (InsightFace)
"""

from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.database.connection import check_database_connection

# Routers
from app.routers import auth, students, faces
from app.routers import auth, students, faces, attendance
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan:
    - Startup: initialize InsightFace once
    - Shutdown: nothing special required
    """
    logger.info("Starting %s v%s", settings.APP_NAME, settings.APP_VERSION)
    try:
        from app.utils.face_utils import init_face_app

        init_face_app(ctx_id=-1)  # CPU by default
        logger.info("Face recognition model ready")
    except Exception as exc:
        # Log but do not crash the whole API – face endpoints will return 503
        logger.error("InsightFace initialization failed: %s", exc)
    yield
    logger.info("Shutting down %s", settings.APP_NAME)


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Face recognition based student attendance management system (Admin-managed).",
    debug=settings.DEBUG,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount routers under /api
app.include_router(auth.router, prefix="/api")
app.include_router(students.router, prefix="/api")
app.include_router(faces.router, prefix="/api")
app.include_router(auth.router, prefix="/api")
app.include_router(students.router, prefix="/api")
app.include_router(faces.router, prefix="/api")
app.include_router(attendance.router, prefix="/api")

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
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content=payload,
        )
    return payload