"""
SQLAlchemy 2.0 Declarative Base.
All models inherit from this Base so Alembic can discover them.
"""

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy models."""
    pass
