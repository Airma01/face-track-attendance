"""
Student management router – Stage 3.
All endpoints require a valid admin JWT.
"""

from typing import Annotated, Optional

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.schemas.student import (
    StudentCreate,
    StudentUpdate,
    StudentRead,
    StudentStatusUpdate,
    StudentListResponse,
)
from app.services import student_service
from app.utils.dependencies import CurrentAdmin   # from Stage 2

router = APIRouter(prefix="/students", tags=["Students"])


@router.post(
    "/",
    response_model=StudentRead,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new student",
)
def create_student(
    data: StudentCreate,
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
):
    if student_service.get_student_by_student_id(db, data.student_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Student ID already exists",
        )
    if data.email and student_service.get_student_by_email(db, data.email):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered",
        )

    student = student_service.create_student(db, data)
    return student


@router.get(
    "/",
    response_model=StudentListResponse,
    summary="List students (with search, filter & pagination)",
)
def list_students(
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    search: Optional[str] = Query(None, description="Search by name or student_id"),
    department: Optional[str] = Query(None),
    is_active: Optional[bool] = Query(None),
):
    items, total = student_service.list_students(
        db, skip=skip, limit=limit, search=search,
        department=department, is_active=is_active
    )
    return StudentListResponse(total=total, skip=skip, limit=limit, items=items)


@router.get(
    "/{student_id}",
    response_model=StudentRead,
    summary="Get one student by ID",
)
def get_student(
    student_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
):
    student = student_service.get_student_by_id(db, student_id)
    if not student:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")
    return student


@router.put(
    "/{student_id}",
    response_model=StudentRead,
    summary="Update student information",
)
def update_student(
    student_id: int,
    data: StudentUpdate,
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
):
    student = student_service.get_student_by_id(db, student_id)
    if not student:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")

    # Check unique constraints if they are being changed
    if data.student_id and data.student_id != student.student_id:
        if student_service.get_student_by_student_id(db, data.student_id):
            raise HTTPException(status_code=400, detail="Student ID already exists")

    if data.email and data.email != student.email:
        if student_service.get_student_by_email(db, data.email):
            raise HTTPException(status_code=400, detail="Email already registered")

    updated = student_service.update_student(db, student, data)
    return updated


@router.patch(
    "/{student_id}/status",
    response_model=StudentRead,
    summary="Activate or deactivate a student",
)
def update_student_status(
    student_id: int,
    data: StudentStatusUpdate,
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
):
    student = student_service.get_student_by_id(db, student_id)
    if not student:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")

    return student_service.set_student_status(db, student, data.is_active)


@router.delete(
    "/{student_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a student",
)
def delete_student(
    student_id: int,
    db: Annotated[Session, Depends(get_db)],
    current_admin: CurrentAdmin,
):
    student = student_service.get_student_by_id(db, student_id)
    if not student:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")

    student_service.delete_student(db, student)
    return None