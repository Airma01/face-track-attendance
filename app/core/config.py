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

    # Optional: useful later for JWT / CORS
    SECRET_KEY: str = "change-me-in-production-use-openssl-rand-hex-32"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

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
