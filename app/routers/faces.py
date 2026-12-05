"""
Face registration + recognition router.

Stage 4:
  POST   /api/faces/register/{student_id}
  GET    /api/faces/student/{student_id}
  DELETE /api/faces/student/{student_id}

Stage 5:
  POST   /api/faces/recognize
"""

from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.database.connection import get_db
from app.schemas.face import (
    FaceDeleteResponse,
    FaceRecognizeResponse,
    FaceRegisterResponse,
    FaceRegistrationStatus,
    RecognizedStudentInfo,
    MultiFaceRecognizeResponse,
)
from app.services import face_service
from app.services import face_recognition_service
from app.services import student_service
from app.utils.dependencies import CurrentAdmin

router = APIRouter(prefix="/faces", tags=["Faces"])

ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}
MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB


async def _read_and_validate_image(file: UploadFile) -> bytes:
    """Validate content type and size, then return raw bytes."""
    content_type = (file.content_type or "").lower().strip()
    if content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported image type '{content_type}'. Use JPEG, PNG or WebP.",
        )

    data = await file.read()
    if not data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Empty file uploaded.",
        )
    if len(data) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Image too large. Maximum size is {MAX_FILE_SIZE_BYTES // (1024 * 1024)} MB.",
        )
    return data


# ---------------------------------------------------------------------------
# Stage 4 – registration
# ---------------------------------------------------------------------------

@router.post(
    "/register/{student_id}",
    response_model=FaceRegisterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a student's face",
)
async def register_student_face(
    student_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
    file: UploadFile = File(..., description="Face image (JPEG/PNG/WebP)"),
):
    student = student_service.get_student_by_id(db, student_id)
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student not found",
        )

    image_bytes = await _read_and_validate_image(file)

    try:
        record = face_service.register_face(db, student, image_bytes)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    return FaceRegisterResponse(
        message="Face registered successfully",
        student_id=student.id,
        embedding_id=record.id,
        model_name=record.model_name,
        registered_at=record.created_at,
    )


@router.get(
    "/student/{student_id}",
    response_model=FaceRegistrationStatus,
    summary="Get face registration status for a student",
)
def get_face_status(
    student_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
):
    student = student_service.get_student_by_id(db, student_id)
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student not found",
        )

    record = face_service.get_embedding_by_student_id(db, student_id)
    if record is None:
        return FaceRegistrationStatus(
            student_id=student_id,
            has_face=False,
            model_name=None,
            registered_at=None,
        )

    return FaceRegistrationStatus(
        student_id=student_id,
        has_face=True,
        model_name=record.model_name,
        registered_at=record.created_at,
    )


@router.delete(
    "/student/{student_id}",
    response_model=FaceDeleteResponse,
    summary="Delete a student's face registration",
)
def delete_student_face(
    student_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
):
    student = student_service.get_student_by_id(db, student_id)
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student not found",
        )

    deleted = face_service.delete_face_for_student(db, student_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No face registration found for this student",
        )

    return FaceDeleteResponse(
        message="Face registration deleted successfully",
        student_id=student_id,
    )


# ---------------------------------------------------------------------------
# Stage 5 – recognition (identify only; no attendance)
# ---------------------------------------------------------------------------

@router.post(
    "/recognize",
    response_model=FaceRecognizeResponse,
    summary="Recognize a face against registered students",
)
async def recognize_face(
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
    file: UploadFile = File(..., description="Face image (JPEG/PNG/WebP)"),
):
    """
    Upload a single-face image. The system compares it to registered
    active-student embeddings and returns a match only if similarity
    meets FACE_RECOGNITION_THRESHOLD.

    Does not create attendance records.
    """
    image_bytes = await _read_and_validate_image(file)

    try:
        result = face_recognition_service.recognize_face(db, image_bytes)
    except ValueError as exc:
        # No face / multiple faces / bad image → controlled response
        msg = str(exc)
        return FaceRecognizeResponse(
            recognized=False,
            student=None,
            similarity=None,
            message=msg,
        )
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    student_info = None
    if result.student is not None:
        student_info = RecognizedStudentInfo(
            id=result.student.id,
            student_id=result.student.student_id,
            first_name=result.student.first_name,
            last_name=result.student.last_name,
            department=result.student.department,
        )

    return FaceRecognizeResponse(
        recognized=result.recognized,
        student=student_info,
        similarity=result.similarity,
        message=result.message,
    )


@router.post(
    "/recognize-multi",
    response_model=MultiFaceRecognizeResponse,
    summary="Detect and recognize all faces in an uploaded frame",
)
async def recognize_multi_face(
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
    file: UploadFile = File(..., description="Camera frame (JPEG/PNG/WebP)"),
):
    image_bytes = await _read_and_validate_image(file)
    try:
        result = await run_in_threadpool(
            face_recognition_service.recognize_multi_faces,
            db,
            image_bytes,
        )
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    return result