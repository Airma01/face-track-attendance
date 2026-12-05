"""
Application configuration using Pydantic Settings.
All sensitive values are loaded from environment variables / .env file.
Never hardcode database credentials or secrets.
"""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Central application settings."""

    # Application
    APP_NAME: str = "FaceTrack Attendance System"
    APP_VERSION: str = "0.1.0"
    DEBUG: bool = False

    # Database (PostgreSQL)
    # Format: postgresql+psycopg2://user:password@host:port/dbname
    DATABASE_URL: str

    # JWT / auth
    SECRET_KEY: str = "change-me-in-production-use-openssl-rand-hex-32"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

    # Face recognition (Stage 5)
    # Cosine similarity threshold for L2-normalized InsightFace (buffalo_l) embeddings.
    # Range: 0.0 – 1.0. Higher = stricter (fewer false accepts, more false rejects).
    # Practical starting value for ArcFace-style embeddings: 0.45
    FACE_RECOGNITION_THRESHOLD: float = 0.45
    # If the top two gallery identities are this close, treat the match as ambiguous.
    FACE_RECOGNITION_AMBIGUITY_MARGIN: float = 0.03

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    """
    Cached settings instance.
    Use this dependency in FastAPI routes instead of creating Settings() repeatedly.
    """
    return Settings()


# Convenience singleton for modules that import settings at module level
settings = get_settings()