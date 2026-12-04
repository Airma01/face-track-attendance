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
from fastapi import Request, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from typing import Annotated, Optional
# Token URL points to the login endpoint (used by Swagger "Authorize")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


def get_token_from_cookie_or_header(
    request: Request,
    token_from_header: Annotated[Optional[str], Depends(oauth2_scheme)] = None,
) -> str:
    # 1. Prefer Authorization header (still works for Postman / Swagger)
    if token_from_header:
        return token_from_header

    # 2. Fallback to HttpOnly cookie
    token = request.cookies.get("access_token")
    if token:
        return token

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated",
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_admin(
    token: Annotated[str, Depends(get_token_from_cookie_or_header)],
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