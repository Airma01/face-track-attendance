"""
Student business logic / CRUD operations.
"""

from typing import Optional, List, Tuple

from sqlalchemy.orm import Session
from sqlalchemy import or_, func

from app.models.student import Student
from app.schemas.student import StudentCreate, StudentUpdate


def get_student_by_id(db: Session, student_id: int) -> Optional[Student]:
    return db.query(Student).filter(Student.id == student_id).first()


def get_student_by_student_id(db: Session, student_id: str) -> Optional[Student]:
    return db.query(Student).filter(Student.student_id == student_id).first()


def get_student_by_email(db: Session, email: str) -> Optional[Student]:
    if not email:
        return None
    return db.query(Student).filter(Student.email == email).first()


def create_student(db: Session, data: StudentCreate) -> Student:
    student = Student(**data.model_dump())
    db.add(student)
    db.commit()
    db.refresh(student)
    return student


def update_student(db: Session, student: Student, data: StudentUpdate) -> Student:
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(student, field, value)
    db.commit()
    db.refresh(student)
    return student


def delete_student(db: Session, student: Student) -> None:
    db.delete(student)
    db.commit()


def set_student_status(db: Session, student: Student, is_active: bool) -> Student:
    student.is_active = is_active
    db.commit()
    db.refresh(student)
    return student


def list_students(
    db: Session,
    skip: int = 0,
    limit: int = 20,
    search: Optional[str] = None,
    department: Optional[str] = None,
    is_active: Optional[bool] = None,
) -> Tuple[List[Student], int]:
    query = db.query(Student)

    if search:
        search_term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Student.student_id.ilike(search_term),
                Student.first_name.ilike(search_term),
                Student.last_name.ilike(search_term),
                func.concat(Student.first_name, " ", Student.last_name).ilike(search_term),
            )
        )

    if department:
        query = query.filter(Student.department.ilike(f"%{department.strip()}%"))

    if is_active is not None:
        query = query.filter(Student.is_active == is_active)

    total = query.count()
    items = query.order_by(Student.created_at.desc()).offset(skip).limit(limit).all()
    return items, total