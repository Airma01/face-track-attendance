"""
Authentication business logic.
"""

from typing import Optional

from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.models.admin import Admin
from app.core.security import get_password_hash, verify_password, create_access_token
from app.schemas.auth import AdminRegister
from app.core.config import settings


def get_admin_by_username(db: Session, username: str) -> Optional[Admin]:
    return db.query(Admin).filter(Admin.username == username).first()


def get_admin_by_email(db: Session, email: str) -> Optional[Admin]:
    return db.query(Admin).filter(Admin.email == email).first()


def get_admin_by_username_or_email(db: Session, identifier: str) -> Optional[Admin]:
    return (
        db.query(Admin)
        .filter(or_(Admin.username == identifier, Admin.email == identifier))
        .first()
    )


def get_admin_by_id(db: Session, admin_id: int) -> Optional[Admin]:
    return db.query(Admin).filter(Admin.id == admin_id).first()


def create_admin(db: Session, data: AdminRegister) -> Admin:
    """Create a new admin. Caller must check for duplicates first."""
    hashed = get_password_hash(data.password)
    admin = Admin(
        full_name=data.full_name,
        username=data.username,
        email=data.email,
        hashed_password=hashed,
        is_active=True,
    )
    db.add(admin)
    db.commit()
    db.refresh(admin)
    return admin


def authenticate_admin(db: Session, username_or_email: str, password: str) -> Optional[Admin]:
    admin = get_admin_by_username_or_email(db, username_or_email)
    if not admin:
        return None
    if not verify_password(password, admin.hashed_password):
        return None
    if not admin.is_active:
        return None
    return admin


def create_admin_access_token(admin: Admin) -> str:
    return create_access_token(
        data={"sub": admin.username, "admin_id": admin.id},
    )


def count_admins(db: Session) -> int:
    return db.query(Admin).count()