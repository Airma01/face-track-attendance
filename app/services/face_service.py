"""
Face registration business logic.

Uses the existing FaceEmbedding model and Student relationship.
Does not store raw images.
"""

from __future__ import annotations

from typing import Optional

from sqlalchemy.orm import Session

from app.models.face_embedding import FaceEmbedding
from app.models.student import Student
from app.utils.face_utils import MODEL_NAME, extract_embedding


def get_embedding_by_student_id(db: Session, student_id: int) -> Optional[FaceEmbedding]:
    """Return the face embedding for a student, or None."""
    return (
        db.query(FaceEmbedding)
        .filter(FaceEmbedding.student_id == student_id)
        .first()
    )


def get_embeddings_by_student_id(db: Session, student_id: int) -> list[FaceEmbedding]:
    """Return every registered face sample for a student."""
    return (
        db.query(FaceEmbedding)
        .filter(FaceEmbedding.student_id == student_id)
        .order_by(FaceEmbedding.created_at.desc())
        .all()
    )


def student_has_face(db: Session, student_id: int) -> bool:
    return get_embedding_by_student_id(db, student_id) is not None


def register_face(
    db: Session,
    student: Student,
    image_bytes: bytes,
) -> FaceEmbedding:
    """
    Extract embedding from image_bytes and persist it for the student.

    Caller is responsible for:
      - verifying the student exists
      - ensuring no embedding already exists (or handling replacement)

    Raises ValueError from extract_embedding on detection failures.
    """
    result = extract_embedding(image_bytes)

    record = FaceEmbedding(
        student_id=student.id,
        embedding=result["embedding"],
        model_name=MODEL_NAME,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    # Keep recognition gallery in sync
    try:
        from app.services.face_recognition_service import invalidate_embedding_cache

        invalidate_embedding_cache()
    except Exception:
        pass

    return record


def delete_face_for_student(db: Session, student_id: int) -> bool:
    """
    Delete the face embedding for a student.
    Returns True if a record was deleted, False if none existed.
    Does not delete the student.
    """
    records = get_embeddings_by_student_id(db, student_id)
    if not records:
        return False
    for record in records:
        db.delete(record)
    db.commit()

    try:
        from app.services.face_recognition_service import invalidate_embedding_cache

        invalidate_embedding_cache()
    except Exception:
        pass

    return True