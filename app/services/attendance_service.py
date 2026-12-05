"""
Attendance business logic – Stage 6.

- Session CRUD and status transitions
- Recognize face + record attendance (reuses Stage 5 recognition)
- Duplicate prevention (application + DB unique constraint)
- Records and summary reports
"""

from __future__ import annotations

import logging
from datetime import date, datetime, timezone
from typing import List, Optional, Tuple

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func

from app.models.attendance import Attendance, AttendanceSession
from app.models.student import Student
from app.schemas.attendance import (
    AttendanceSessionCreate,
    AttendanceSessionUpdate,
)
from app.services import face_recognition_service

logger = logging.getLogger(__name__)

VALID_STATUSES = {"scheduled", "active", "completed", "cancelled"}
ALLOWED_TRANSITIONS = {
    "scheduled": {"active", "cancelled"},
    "active": {"completed", "cancelled"},
    "completed": set(),
    "cancelled": set(),
}


def get_session_by_id(db: Session, session_id: int) -> Optional[AttendanceSession]:
    return (
        db.query(AttendanceSession)
        .filter(AttendanceSession.id == session_id)
        .first()
    )


def create_session(
    db: Session,
    data: AttendanceSessionCreate,
    admin_id: Optional[int] = None,
) -> AttendanceSession:
    session = AttendanceSession(
        title=data.title.strip(),
        course_name=data.course_name.strip() if data.course_name else None,
        department=data.department.strip() if data.department else None,
        session_date=data.session_date,
        start_time=data.start_time,
        end_time=data.end_time,
        notes=data.notes,
        status="scheduled",
        created_by=admin_id,
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


def update_session(
    db: Session,
    session: AttendanceSession,
    data: AttendanceSessionUpdate,
) -> AttendanceSession:
    payload = data.model_dump(exclude_unset=True)
    for key, value in payload.items():
        if isinstance(value, str):
            value = value.strip() or None
        setattr(session, key, value)
    db.commit()
    db.refresh(session)
    return session


def change_session_status(
    db: Session,
    session: AttendanceSession,
    new_status: str,
) -> AttendanceSession:
    new_status = new_status.lower().strip()
    if new_status not in VALID_STATUSES:
        raise ValueError(f"Invalid status '{new_status}'")

    current = session.status
    allowed = ALLOWED_TRANSITIONS.get(current, set())
    if new_status not in allowed:
        raise ValueError(
            f"Cannot change session from '{current}' to '{new_status}'"
        )

    session.status = new_status
    db.commit()
    db.refresh(session)
    return session


def list_sessions(
    db: Session,
    skip: int = 0,
    limit: int = 20,
    status: Optional[str] = None,
    department: Optional[str] = None,
    session_date: Optional[date] = None,
    search: Optional[str] = None,
) -> Tuple[List[AttendanceSession], int]:
    query = db.query(AttendanceSession)

    if status:
        query = query.filter(AttendanceSession.status == status.lower().strip())
    if department:
        query = query.filter(
            AttendanceSession.department.ilike(f"%{department.strip()}%")
        )
    if session_date:
        query = query.filter(AttendanceSession.session_date == session_date)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            (AttendanceSession.title.ilike(term))
            | (AttendanceSession.course_name.ilike(term))
        )

    total = query.count()
    items = (
        query.order_by(
            AttendanceSession.session_date.desc(),
            AttendanceSession.created_at.desc(),
        )
        .offset(skip)
        .limit(limit)
        .all()
    )
    return items, total


def count_records_for_session(db: Session, session_id: int) -> int:
    return (
        db.query(func.count(Attendance.id))
        .filter(Attendance.session_id == session_id)
        .scalar()
        or 0
    )


def get_existing_attendance(
    db: Session, session_id: int, student_id: int
) -> Optional[Attendance]:
    return (
        db.query(Attendance)
        .filter(
            Attendance.session_id == session_id,
            Attendance.student_id == student_id,
        )
        .first()
    )


def is_student_eligible(
    db: Session,
    student: Student,
    session: AttendanceSession,
) -> Tuple[bool, str]:
    if not student.is_active:
        return False, "Student is inactive"

    if session.department and student.department:
        if session.department.strip().lower() != student.department.strip().lower():
            return (
                False,
                f"Student department '{student.department}' does not match "
                f"session department '{session.department}'",
            )

    return True, "Eligible"


def record_attendance_from_recognition(
    db: Session,
    session_id: int,
    image_bytes: bytes,
) -> dict:
    session = get_session_by_id(db, session_id)
    if session is None:
        raise ValueError("Attendance session not found")

    if session.status != "active":
        raise ValueError(
            f"Cannot record attendance: session is '{session.status}' "
            "(must be 'active')"
        )

    # Stage 5 recognition — reused, not reimplemented
    result = face_recognition_service.recognize_face(db, image_bytes)

    if not result.recognized or result.student is None:
        return {
            "recognized": False,
            "attendance_recorded": False,
            "duplicate": False,
            "student": None,
            "attendance": None,
            "similarity": result.similarity,
            "message": result.message or "Unknown person",
        }

    student = (
        db.query(Student)
        .filter(Student.id == result.student.id)
        .first()
    )
    if student is None:
        return {
            "recognized": False,
            "attendance_recorded": False,
            "duplicate": False,
            "student": None,
            "attendance": None,
            "similarity": result.similarity,
            "message": "Recognized student no longer exists",
        }

    eligible, reason = is_student_eligible(db, student, session)
    if not eligible:
        return {
            "recognized": True,
            "attendance_recorded": False,
            "duplicate": False,
            "student": {
                "id": student.id,
                "student_id": student.student_id,
                "first_name": student.first_name,
                "last_name": student.last_name,
                "department": student.department,
            },
            "attendance": None,
            "similarity": result.similarity,
            "message": reason,
        }

    existing = get_existing_attendance(db, session.id, student.id)
    if existing is not None:
        return {
            "recognized": True,
            "attendance_recorded": False,
            "duplicate": True,
            "student": {
                "id": student.id,
                "student_id": student.student_id,
                "first_name": student.first_name,
                "last_name": student.last_name,
                "department": student.department,
            },
            "attendance": {
                "id": existing.id,
                "session_id": existing.session_id,
                "student_id": existing.student_id,
                "attendance_date": existing.attendance_date,
                "check_in_time": existing.check_in_time,
                "status": existing.status,
                "recognition_similarity": existing.recognition_similarity,
                "recognition_method": existing.recognition_method,
                "created_at": existing.created_at,
                "student": None,
            },
            "similarity": result.similarity,
            "message": "Attendance already recorded for this session",
        }

    now = datetime.now(timezone.utc)
    record = Attendance(
        session_id=session.id,
        student_id=student.id,
        attendance_date=session.session_date,
        check_in_time=now,
        status="present",
        recognition_similarity=result.similarity,
        recognition_method="face",
    )
    db.add(record)
    try:
        db.commit()
        db.refresh(record)
    except IntegrityError:
        db.rollback()
        return {
            "recognized": True,
            "attendance_recorded": False,
            "duplicate": True,
            "student": {
                "id": student.id,
                "student_id": student.student_id,
                "first_name": student.first_name,
                "last_name": student.last_name,
                "department": student.department,
            },
            "attendance": None,
            "similarity": result.similarity,
            "message": "Attendance already recorded for this session",
        }

    return {
        "recognized": True,
        "attendance_recorded": True,
        "duplicate": False,
        "student": {
            "id": student.id,
            "student_id": student.student_id,
            "first_name": student.first_name,
            "last_name": student.last_name,
            "department": student.department,
        },
        "attendance": {
            "id": record.id,
            "session_id": record.session_id,
            "student_id": record.student_id,
            "attendance_date": record.attendance_date,
            "check_in_time": record.check_in_time,
            "status": record.status,
            "recognition_similarity": record.recognition_similarity,
            "recognition_method": record.recognition_method,
            "created_at": record.created_at,
            "student": None,
        },
        "similarity": result.similarity,
        "message": "Attendance recorded successfully",
    }


def list_session_records(
    db: Session,
    session_id: int,
    skip: int = 0,
    limit: int = 50,
    search: Optional[str] = None,
) -> Tuple[List[Attendance], int]:
    query = (
        db.query(Attendance)
        .options(joinedload(Attendance.student))
        .filter(Attendance.session_id == session_id)
    )

    if search:
        term = f"%{search.strip()}%"
        query = query.join(Student).filter(
            (Student.student_id.ilike(term))
            | (Student.first_name.ilike(term))
            | (Student.last_name.ilike(term))
        )

    total = query.count()
    items = (
        query.order_by(Attendance.check_in_time.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return items, total


def list_student_attendance(
    db: Session,
    student_pk: int,
    skip: int = 0,
    limit: int = 50,
) -> Tuple[List[Attendance], int]:
    query = (
        db.query(Attendance)
        .options(joinedload(Attendance.session))
        .filter(Attendance.student_id == student_pk)
    )
    total = query.count()
    items = (
        query.order_by(Attendance.attendance_date.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return items, total


def get_summary(
    db: Session,
    session_date: Optional[date] = None,
    department: Optional[str] = None,
    session_id: Optional[int] = None,
) -> dict:
    today = date.today()

    total_students = (
        db.query(func.count(Student.id))
        .filter(Student.is_active.is_(True))
        .scalar()
        or 0
    )

    session_q = db.query(AttendanceSession)
    if session_id:
        session_q = session_q.filter(AttendanceSession.id == session_id)
    if session_date:
        session_q = session_q.filter(AttendanceSession.session_date == session_date)
    if department:
        session_q = session_q.filter(
            AttendanceSession.department.ilike(f"%{department.strip()}%")
        )

    sessions = session_q.order_by(AttendanceSession.session_date.desc()).limit(50).all()

    active_sessions = (
        db.query(func.count(AttendanceSession.id))
        .filter(AttendanceSession.status == "active")
        .scalar()
        or 0
    )

    present_today = (
        db.query(func.count(Attendance.id))
        .filter(Attendance.attendance_date == today)
        .scalar()
        or 0
    )

    session_summaries = []
    for s in sessions:
        present = count_records_for_session(db, s.id)
        eligible = None
        percentage = None
        if s.department:
            eligible = (
                db.query(func.count(Student.id))
                .filter(
                    Student.is_active.is_(True),
                    Student.department.ilike(s.department),
                )
                .scalar()
                or 0
            )
            if eligible > 0:
                percentage = round((present / eligible) * 100, 1)

        session_summaries.append(
            {
                "session_id": s.id,
                "title": s.title,
                "session_date": s.session_date,
                "department": s.department,
                "status": s.status,
                "present_count": present,
                "total_eligible": eligible,
                "attendance_percentage": percentage,
            }
        )

    return {
        "total_sessions": len(sessions) if (session_date or department or session_id) else (
            db.query(func.count(AttendanceSession.id)).scalar() or 0
        ),
        "active_sessions": active_sessions,
        "total_present_today": present_today,
        "total_students": total_students,
        "sessions": session_summaries,
    }
def list_all_records(
    db: Session,
    skip: int = 0,
    limit: int = 50,
    session_id: Optional[int] = None,
    session_date: Optional[date] = None,
    status: Optional[str] = None,
    department: Optional[str] = None,
    search: Optional[str] = None,
) -> Tuple[List[Attendance], int]:
    """List attendance records across sessions with optional filters."""
    query = (
        db.query(Attendance)
        .options(joinedload(Attendance.student), joinedload(Attendance.session))
    )

    if session_id is not None:
        query = query.filter(Attendance.session_id == session_id)
    if session_date is not None:
        query = query.filter(Attendance.attendance_date == session_date)
    if status:
        query = query.filter(Attendance.status == status.strip().lower())
    if department:
        query = query.join(AttendanceSession, Attendance.session_id == AttendanceSession.id).filter(
            AttendanceSession.department.ilike(f"%{department.strip()}%")
        )
    if search:
        term = f"%{search.strip()}%"
        query = query.join(Student, Attendance.student_id == Student.id).filter(
            (Student.student_id.ilike(term))
            | (Student.first_name.ilike(term))
            | (Student.last_name.ilike(term))
        )

    total = query.count()
    items = (
        query.order_by(Attendance.check_in_time.desc().nullslast(), Attendance.id.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return items, total