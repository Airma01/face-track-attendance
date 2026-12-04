"""
Face recognition business logic – Stage 5.

Identifies a person by comparing a captured face embedding against
registered active-student embeddings. Does NOT record attendance.
"""

from __future__ import annotations

import logging
import threading
from dataclasses import dataclass
from typing import List, Optional, Tuple

import numpy as np
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.models.face_embedding import FaceEmbedding
from app.models.student import Student
from app.utils.face_utils import (
    EMBEDDING_DIM,
    cosine_similarity_matrix,
    extract_embedding,
)

logger = logging.getLogger(__name__)


@dataclass
class RecognizedStudent:
    id: int
    student_id: str
    first_name: str
    last_name: str
    department: str


@dataclass
class RecognitionResult:
    recognized: bool
    student: Optional[RecognizedStudent]
    similarity: Optional[float]
    message: str


# ---------------------------------------------------------------------------
# Simple in-memory gallery cache (no Redis)
# Invalidated whenever a face is registered or deleted.
# ---------------------------------------------------------------------------
_cache_lock = threading.Lock()
_cache_valid = False
_cache_student_ids: List[int] = []
_cache_embeddings: Optional[np.ndarray] = None  # shape (N, 512)
_cache_students: List[RecognizedStudent] = []


def invalidate_embedding_cache() -> None:
    """Call after register / delete so the next recognize reloads from DB."""
    global _cache_valid
    with _cache_lock:
        _cache_valid = False
    logger.debug("Face embedding gallery cache invalidated")


def _load_gallery(db: Session) -> Tuple[List[int], np.ndarray, List[RecognizedStudent]]:
    """
    Load embeddings for active students only.
    Students without embeddings or inactive students are skipped.
    """
    rows = (
        db.query(FaceEmbedding)
        .join(Student, Student.id == FaceEmbedding.student_id)
        .options(joinedload(FaceEmbedding.student))
        .filter(Student.is_active.is_(True))
        .all()
    )

    student_ids: List[int] = []
    vectors: List[List[float]] = []
    students: List[RecognizedStudent] = []

    for row in rows:
        emb = row.embedding
        if not emb or len(emb) != EMBEDDING_DIM:
            continue
        student = row.student
        if student is None or not student.is_active:
            continue
        student_ids.append(student.id)
        vectors.append(emb)
        students.append(
            RecognizedStudent(
                id=student.id,
                student_id=student.student_id,
                first_name=student.first_name,
                last_name=student.last_name,
                department=student.department,
            )
        )

    if vectors:
        gallery = np.asarray(vectors, dtype=np.float64)
    else:
        gallery = np.zeros((0, EMBEDDING_DIM), dtype=np.float64)

    return student_ids, gallery, students


def _get_gallery(db: Session) -> Tuple[List[int], np.ndarray, List[RecognizedStudent]]:
    global _cache_valid, _cache_student_ids, _cache_embeddings, _cache_students

    with _cache_lock:
        if _cache_valid and _cache_embeddings is not None:
            return _cache_student_ids, _cache_embeddings, _cache_students

    student_ids, gallery, students = _load_gallery(db)

    with _cache_lock:
        _cache_student_ids = student_ids
        _cache_embeddings = gallery
        _cache_students = students
        _cache_valid = True

    return student_ids, gallery, students


def recognize_face(db: Session, image_bytes: bytes) -> RecognitionResult:
    """
    Detect exactly one face, extract embedding, compare against gallery.

    Returns RecognitionResult – never exposes stored embeddings.
    Raises ValueError for invalid image / 0 faces / multiple faces
    (caller maps these to HTTP responses).
    """
    result = extract_embedding(image_bytes)
    query = np.asarray(result["embedding"], dtype=np.float64)

    _, gallery, students = _get_gallery(db)

    if gallery.shape[0] == 0:
        return RecognitionResult(
            recognized=False,
            student=None,
            similarity=None,
            message="No registered faces in the system",
        )

    scores = cosine_similarity_matrix(query, gallery)
    best_idx = int(np.argmax(scores))
    best_score = float(scores[best_idx])
    threshold = float(settings.FACE_RECOGNITION_THRESHOLD)

    if best_score >= threshold:
        match = students[best_idx]
        return RecognitionResult(
            recognized=True,
            student=match,
            similarity=round(best_score, 4),
            message="Student recognized successfully",
        )

    return RecognitionResult(
        recognized=False,
        student=None,
        similarity=round(best_score, 4),
        message="Unknown person",
    )