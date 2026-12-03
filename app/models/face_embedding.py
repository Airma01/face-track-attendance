"""
FaceEmbedding model – stores the numerical face vector only.
Raw images are never stored in the database.
"""

from datetime import datetime
from typing import List, TYPE_CHECKING

from sqlalchemy import String, DateTime, ForeignKey, func
from sqlalchemy.dialects.postgresql import ARRAY, FLOAT
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base

if TYPE_CHECKING:
    from app.models.student import Student


class FaceEmbedding(Base):
    __tablename__ = "face_embeddings"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    student_id: Mapped[int] = mapped_column(
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    # InsightFace (buffalo_l) produces 512-dimensional float vectors
    embedding: Mapped[List[float]] = mapped_column(ARRAY(FLOAT), nullable=False)
    model_name: Mapped[str] = mapped_column(
        String(100), nullable=False, default="buffalo_l"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    # Relationship
    student: Mapped["Student"] = relationship(
        "Student",
        back_populates="face_embeddings",
    )

    def __repr__(self) -> str:
        return f"<FaceEmbedding(id={self.id}, student_id={self.student_id}, model={self.model_name})>"
