"""
Attendance router – Stage 6.

Session management, face-based automatic attendance, records, and reports.
All endpoints require an authenticated admin.
"""

from datetime import date
from typing import Annotated, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.database.connection import get_db
from app.schemas.attendance import (
    AttendanceSessionCreate,
    AttendanceSessionUpdate,
    AttendanceSessionStatusUpdate,
    AttendanceSessionRead,
    AttendanceSessionListResponse,
    AttendanceRecordRead,
    AttendanceRecordListResponse,
    AttendanceRecognizeResponse,
    FaceDetectionResponse,
    AttendanceStudentInfo,
    AttendanceSummaryResponse,
    SessionSummary,
    MultiAttendanceRecognizeResponse,
)
from app.services import attendance_service
from app.services import student_service
from app.utils.dependencies import CurrentAdmin
from app.utils.face_utils import detect_faces

router = APIRouter(prefix="/attendance", tags=["Attendance"])

ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}
MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB


@router.post(
    "/detect-face",
    response_model=FaceDetectionResponse,
    summary="Detect faces in a webcam frame",
)
async def detect_attendance_faces(
    current_admin: CurrentAdmin,
    file: UploadFile = File(..., description="Webcam frame (JPEG/PNG/WebP)"),
):
    image_bytes = await _read_and_validate_image(file)

    try:
        detection = await run_in_threadpool(detect_faces, image_bytes)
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

    return FaceDetectionResponse(**detection)


async def _read_and_validate_image(file: UploadFile) -> bytes:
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


def _session_to_read(session, record_count: Optional[int] = None) -> AttendanceSessionRead:
    data = AttendanceSessionRead.model_validate(session)
    if record_count is not None:
        data.record_count = record_count
    return data


def _record_to_read(record) -> AttendanceRecordRead:
    from app.schemas.attendance import AttendanceSessionBrief
    student_info = None
    if record.student is not None:
        student_info = AttendanceStudentInfo(
            id=record.student.id,
            student_id=record.student.student_id,
            first_name=record.student.first_name,
            last_name=record.student.last_name,
            department=record.student.department,
        )
    session_info = None
    if getattr(record, "session", None) is not None:
        session_info = AttendanceSessionBrief(
            id=record.session.id,
            title=record.session.title,
            session_date=record.session.session_date,
            department=record.session.department,
            status=record.session.status,
        )
    return AttendanceRecordRead(
        id=record.id,
        session_id=record.session_id,
        student_id=record.student_id,
        attendance_date=record.attendance_date,
        check_in_time=record.check_in_time,
        status=record.status,
        recognition_similarity=record.recognition_similarity,
        recognition_method=record.recognition_method,
        created_at=record.created_at,
        student=student_info,
        session=session_info,
    )


@router.post(
    "/sessions",
    response_model=AttendanceSessionRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create an attendance session",
)
def create_session(
    data: AttendanceSessionCreate,
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
):
    session = attendance_service.create_session(
        db, data, admin_id=current_admin.id
    )
    return _session_to_read(session, record_count=0)


@router.get(
    "/sessions",
    response_model=AttendanceSessionListResponse,
    summary="List attendance sessions",
)
def list_sessions(
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    status_filter: Optional[str] = Query(None, alias="status"),
    department: Optional[str] = None,
    session_date: Optional[date] = None,
    search: Optional[str] = None,
):
    items, total = attendance_service.list_sessions(
        db,
        skip=skip,
        limit=limit,
        status=status_filter,
        department=department,
        session_date=session_date,
        search=search,
    )
    reads = []
    for s in items:
        count = attendance_service.count_records_for_session(db, s.id)
        reads.append(_session_to_read(s, record_count=count))
    return AttendanceSessionListResponse(
        items=reads, total=total, skip=skip, limit=limit
    )


@router.get(
    "/sessions/{session_id}",
    response_model=AttendanceSessionRead,
    summary="Get session details",
)
def get_session(
    session_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
):
    session = attendance_service.get_session_by_id(db, session_id)
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Attendance session not found",
        )
    count = attendance_service.count_records_for_session(db, session.id)
    return _session_to_read(session, record_count=count)


@router.patch(
    "/sessions/{session_id}",
    response_model=AttendanceSessionRead,
    summary="Update session details",
)
def update_session(
    session_id: int,
    data: AttendanceSessionUpdate,
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
):
    session = attendance_service.get_session_by_id(db, session_id)
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Attendance session not found",
        )
    if session.status in ("completed", "cancelled"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot edit a {session.status} session",
        )
    session = attendance_service.update_session(db, session, data)
    count = attendance_service.count_records_for_session(db, session.id)
    return _session_to_read(session, record_count=count)


@router.patch(
    "/sessions/{session_id}/status",
    response_model=AttendanceSessionRead,
    summary="Change session status (activate / complete / cancel)",
)
def change_session_status(
    session_id: int,
    data: AttendanceSessionStatusUpdate,
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
):
    session = attendance_service.get_session_by_id(db, session_id)
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Attendance session not found",
        )
    try:
        session = attendance_service.change_session_status(
            db, session, data.status
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    count = attendance_service.count_records_for_session(db, session.id)
    return _session_to_read(session, record_count=count)


@router.post(
    "/recognize/{session_id}",
    response_model=AttendanceRecognizeResponse,
    summary="Recognize face and record attendance for an active session",
)
async def recognize_and_record(
    session_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
    file: UploadFile = File(..., description="Face image (JPEG/PNG/WebP)"),
):
    image_bytes = await _read_and_validate_image(file)

    try:
        result = attendance_service.record_attendance_from_recognition(
            db, session_id, image_bytes, current_admin.id
        )
    except PermissionError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=str(exc),
        ) from exc
    except ValueError as exc:
        msg = str(exc)
        if "not found" in msg.lower():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail=msg
            ) from exc
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=msg
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    student = None
    if result.get("student"):
        student = AttendanceStudentInfo(**result["student"])

    attendance = None
    if result.get("attendance"):
        att = result["attendance"]
        attendance = AttendanceRecordRead(
            id=att["id"],
            session_id=att["session_id"],
            student_id=att["student_id"],
            attendance_date=att["attendance_date"],
            check_in_time=att.get("check_in_time"),
            status=att["status"],
            recognition_similarity=att.get("recognition_similarity"),
            recognition_method=att.get("recognition_method", "face"),
            created_at=att["created_at"],
            student=student,
        )

    return AttendanceRecognizeResponse(
        recognized=result["recognized"],
        attendance_recorded=result["attendance_recorded"],
        duplicate=result.get("duplicate", False),
        student=student,
        attendance=attendance,
        similarity=result.get("similarity"),
        message=result["message"],
    )


@router.post(
    "/recognize-multi/{session_id}",
    response_model=MultiAttendanceRecognizeResponse,
    summary="Detect and process attendance for every face in a webcam frame",
)
async def recognize_and_record_multi(
    session_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
    file: UploadFile = File(..., description="Webcam frame (JPEG/PNG/WebP)"),
):
    image_bytes = await _read_and_validate_image(file)
    try:
        result = await run_in_threadpool(
            attendance_service.record_attendance_from_multi_face_frame,
            db,
            session_id,
            image_bytes,
            current_admin.id,
        )
    except PermissionError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=str(exc),
        ) from exc
    except ValueError as exc:
        msg = str(exc)
        if "not found" in msg.lower():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=msg) from exc
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    return result


@router.get(
    "/sessions/{session_id}/records",
    response_model=AttendanceRecordListResponse,
    summary="List attendance records for a session",
)
def list_session_records(
    session_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    search: Optional[str] = None,
):
    session = attendance_service.get_session_by_id(db, session_id)
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Attendance session not found",
        )

    items, total = attendance_service.list_session_records(
        db, session_id, skip=skip, limit=limit, search=search
    )
    reads = [_record_to_read(r) for r in items]
    return AttendanceRecordListResponse(
        items=reads,
        total=total,
        skip=skip,
        limit=limit,
        session=_session_to_read(
            session,
            record_count=attendance_service.count_records_for_session(db, session.id),
        ),
    )


@router.get(
    "/students/{student_id}",
    response_model=AttendanceRecordListResponse,
    summary="Attendance history for one student (by internal PK)",
)
def student_attendance_history(
    student_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
):
    student = student_service.get_student_by_id(db, student_id)
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student not found",
        )

    items, total = attendance_service.list_student_attendance(
        db, student_id, skip=skip, limit=limit
    )
    reads = [_record_to_read(r) for r in items]
    return AttendanceRecordListResponse(
        items=reads, total=total, skip=skip, limit=limit, session=None
    )

@router.get(
    "/records",
    response_model=AttendanceRecordListResponse,
    summary="List attendance records (global, with filters)",
)
def list_all_records(
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    session_id: Optional[int] = None,
    session_date: Optional[date] = None,
    status: Optional[str] = None,
    department: Optional[str] = None,
    search: Optional[str] = None,
):
    items, total = attendance_service.list_all_records(
        db,
        skip=skip,
        limit=limit,
        session_id=session_id,
        session_date=session_date,
        status=status,
        department=department,
        search=search,
    )
    reads = [_record_to_read(r) for r in items]
    return AttendanceRecordListResponse(
        items=reads, total=total, skip=skip, limit=limit, session=None
    )
@router.get(
    "/reports/summary",
    response_model=AttendanceSummaryResponse,
    summary="Attendance summary statistics",
)
def attendance_summary(
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
    session_date: Optional[date] = None,
    department: Optional[str] = None,
    session_id: Optional[int] = None,
):
    data = attendance_service.get_summary(
        db,
        session_date=session_date,
        department=department,
        session_id=session_id,
    )
    sessions = [SessionSummary(**s) for s in data["sessions"]]
    return AttendanceSummaryResponse(
        total_sessions=data["total_sessions"],
        active_sessions=data["active_sessions"],
        total_present_today=data["total_present_today"],
        total_students=data["total_students"],
        sessions=sessions,
    )