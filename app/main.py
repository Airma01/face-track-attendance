"""
FastAPI application entry point.
Stage 1: root + health endpoints.
Stage 2: Admin authentication router registered.
"""

from fastapi import FastAPI, status
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.database.connection import check_database_connection

# Routers
from app.routers import auth
from app.routers import auth, students   # add students

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Face recognition based student attendance management system (Admin-managed).",
    debug=settings.DEBUG,
)
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],  # your React Vite port
    allow_credentials=True,          # ← very important
    allow_methods=["*"],
    allow_headers=["*"],
)
# Mount authentication under /api
app.include_router(auth.router, prefix="/api")
# ...
app.include_router(auth.router, prefix="/api")
app.include_router(students.router, prefix="/api")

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
# from app.routers import students, faces, attendance
# app.include_router(students.router, prefix="/api")
# ...