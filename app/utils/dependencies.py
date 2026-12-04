"""
FastAPI dependencies for authentication and authorization.
"""

from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.core.security import decode_access_token
from app.services.auth_service import get_admin_by_id
from app.models.admin import Admin

# Token URL points to the login endpoint (used by Swagger "Authorize")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def get_current_admin(
    token: Annotated[str, Depends(oauth2_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> Admin:
    """
    Dependency that extracts and validates the JWT,
    then returns the corresponding active Admin.
    Raises 401 on any failure.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    payload = decode_access_token(token)
    if payload is None:
        raise credentials_exception

    admin_id: int | None = payload.get("admin_id")
    if admin_id is None:
        raise credentials_exception

    admin = get_admin_by_id(db, admin_id)
    if admin is None:
        raise credentials_exception

    if not admin.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive administrator",
        )

    return admin


# Convenience type alias
CurrentAdmin = Annotated[Admin, Depends(get_current_admin)]