"""
Authentication router – Stage 2.
Endpoints:
  POST /api/auth/register
  POST /api/auth/login
  GET  /api/auth/me
  POST /api/auth/logout
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.schemas.auth import Token, AdminRegister, AdminLogin
from app.schemas.admin import AdminRead
from app.services import auth_service
from app.utils.dependencies import get_current_admin, CurrentAdmin
from app.models.admin import Admin

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=AdminRead,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new administrator",
)
def register_admin(
    data: AdminRegister,
    db: Annotated[Session, Depends(get_db)],
):
    """
    Register a new administrator.

    Security note:
    - Public registration is allowed only while the admins table is empty
      (bootstrap the first admin).
    - After the first admin exists, this endpoint is disabled.
    - In production you should further restrict this (remove the endpoint,
      protect with a one-time setup token, or use an admin-only create endpoint).
    """
    # Bootstrap rule: only allow registration when no admins exist yet
    if auth_service.count_admins(db) > 0:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Public admin registration is disabled. Contact an existing administrator.",
        )

    # Duplicate checks
    if auth_service.get_admin_by_username(db, data.username):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already registered",
        )
    if auth_service.get_admin_by_email(db, data.email):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered",
        )

    admin = auth_service.create_admin(db, data)
    return admin


@router.post(
    "/login",
    response_model=Token,
    summary="Admin login (returns JWT)",
)
def login_admin(
    form_data: Annotated[OAuth2PasswordRequestForm, Depends()],
    db: Annotated[Session, Depends(get_db)],
):
    """
    Authenticate with username/email + password.
    Returns a JWT access token.
    Compatible with Swagger UI "Authorize" button (OAuth2PasswordBearer).
    """
    admin = auth_service.authenticate_admin(
        db, form_data.username, form_data.password
    )
    if not admin:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username/email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = auth_service.create_admin_access_token(admin)
    return Token(access_token=access_token, token_type="bearer")


@router.get(
    "/me",
    response_model=AdminRead,
    summary="Get current authenticated admin",
)
def read_current_admin(current_admin: CurrentAdmin):
    """Return the currently authenticated administrator."""
    return current_admin


@router.post(
    "/logout",
    summary="Logout (client-side token discard)",
)
def logout(current_admin: CurrentAdmin):
    """
    Stateless JWT logout.

    Because JWTs are self-contained and stateless, true server-side
    invalidation requires extra machinery (token blacklist / version
    column / short-lived tokens + refresh tokens).

    This endpoint simply confirms the token is valid and returns success.
    The client MUST discard the token.

    For production revocation strategies see the architecture notes below.
    """
    return {
        "message": "Successfully logged out. Please discard the access token on the client.",
        "admin": current_admin.username,
    }