import uuid
from fastapi_users import schemas
from pydantic import BaseModel, Field


class UserRead(schemas.BaseUser[uuid.UUID]):
    lichess_username: str | None = None
    chesscom_username: str | None = None
    has_own_api_key: bool = False
    is_premium: bool = False
    premium_active: bool = False


class SignupSource(BaseModel):
    """First-touch attribution captured client-side (ci_src cookie). Extra
    keys are ignored. Never echoed back — not part of UserRead."""

    ref: str | None = Field(default=None, max_length=255)
    utm_source: str | None = Field(default=None, max_length=100)
    utm_medium: str | None = Field(default=None, max_length=100)
    utm_campaign: str | None = Field(default=None, max_length=100)
    landing: str | None = Field(default=None, max_length=200)


class UserCreate(schemas.BaseUserCreate):
    signup_source: SignupSource | None = None


class UserUpdate(schemas.BaseUserUpdate):
    lichess_username: str | None = None
    chesscom_username: str | None = None
    # Write-only: set to unlock all AI features for free using the user's own
    # Anthropic key; send "" to remove it. Never echoed back — see UserRead.
    own_anthropic_api_key: str | None = None
