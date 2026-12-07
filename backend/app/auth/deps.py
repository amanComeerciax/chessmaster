from fastapi import Depends, HTTPException, status

from .users import fastapi_users
from .models import User

current_active_user = fastapi_users.current_user(active=True)


def current_verified_user(user: User = Depends(current_active_user)) -> User:
    if not user.is_verified:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Email not verified")
    return user


_optional_active_user = fastapi_users.current_user(active=True, optional=True)


async def require_admin(user: User | None = Depends(_optional_active_user)) -> User:
    """Superuser gate. Returns 404 (not 401/403) so /api/admin/* never
    advertises its existence to anonymous or non-admin callers."""
    if user is None or not user.is_superuser:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not Found")
    return user
