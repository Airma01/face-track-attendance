"""
Pydantic schemas for face registration and recognition endpoints.
Embeddings are never exposed in API responses.
"""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class FaceRegistrationStatus(BaseModel):
    """Whether a student has a registered face (no embedding data)."""

    student_id: int
    has_face: bool
    model_name: Optional[str] = None
    registered_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class FaceRegisterResponse(BaseModel):
    """Success response after registering a face."""

    message: str
    student_id: int
    embedding_id: int
    model_name: str
    registered_at: datetime

    model_config = ConfigDict(from_attributes=True)


class FaceDeleteResponse(BaseModel):
    message: str
    student_id: int


# ---- Stage 5: recognition ----

class RecognizedStudentInfo(BaseModel):
    """Minimal student info returned on a successful match."""

    id: int
    student_id: str
    first_name: str
    last_name: str
    department: str

    model_config = ConfigDict(from_attributes=True)


class FaceRecognizeResponse(BaseModel):
    """
    Result of a face recognition attempt.
    similarity is None when no face was usable or gallery is empty.
    """

    recognized: bool
    student: Optional[RecognizedStudentInfo] = None
    similarity: Optional[float] = Field(
        None,
        description="Cosine similarity of the best match (0–1). None if no comparison ran.",
    )
    message: str


class MultiDetectedFace(BaseModel):
    person_id: Optional[int] = None
    student_id: Optional[str] = None
    student_name: Optional[str] = None
    similarity_score: Optional[float] = None
    recognition_status: str
    bounding_box: list[float]
    det_score: float = 0.0
    message: str


class MultiFaceRecognizeResponse(BaseModel):
    width: int
    height: int
    detected_faces: int
    recognized_count: int
    unknown_count: int
    faces: list[MultiDetectedFace]
    unknown_faces: list[MultiDetectedFace]