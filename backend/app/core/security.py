from datetime import UTC, datetime, timedelta
from typing import Literal
from uuid import UUID

import bcrypt
import jwt

from app.config import Settings

REFRESH_COOKIE_NAME = "flourish_refresh_token"
REFRESH_COOKIE_PATH = "/api/v1/auth"
TokenType = Literal["access", "refresh"]

# Precomputed dummy hash used when a user does not exist or uses OAuth only,
# keeping failed login response timing consistent across accounts.
_DUMMY_BCRYPT_HASH = bcrypt.hashpw(b"dummy-timing-guard", bcrypt.gensalt()).decode(
    "utf-8"
)


class InvalidTokenError(ValueError):
    """Raised when a JWT is malformed, expired, invalid, or the wrong token type."""


def hash_password(plain_password: str) -> str:
    password_bytes = plain_password.encode("utf-8")
    hashed_bytes = bcrypt.hashpw(password_bytes, bcrypt.gensalt())
    return hashed_bytes.decode("utf-8")


def verify_password(plain_password: str, hashed_password: str | None) -> bool:
    password_bytes = plain_password.encode("utf-8")
    if len(password_bytes) > 72:
        return False
    if hashed_password is None:
        bcrypt.checkpw(password_bytes, _DUMMY_BCRYPT_HASH.encode("utf-8"))
        return False
    return bcrypt.checkpw(password_bytes, hashed_password.encode("utf-8"))


def _create_signed_token(
    user_id: UUID | str,
    token_type: TokenType,
    expires_delta: timedelta,
    settings: Settings,
) -> str:
    issued_at = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "type": token_type,
        "iat": issued_at,
        "exp": issued_at + expires_delta,
    }
    return jwt.encode(
        payload,
        settings.jwt_secret_key,
        algorithm=settings.jwt_algorithm,
    )


def create_access_token(user_id: UUID | str, settings: Settings) -> str:
    return _create_signed_token(
        user_id=user_id,
        token_type="access",
        expires_delta=timedelta(minutes=settings.access_token_expire_minutes),
        settings=settings,
    )


def create_refresh_token(user_id: UUID | str, settings: Settings) -> str:
    return _create_signed_token(
        user_id=user_id,
        token_type="refresh",
        expires_delta=timedelta(days=settings.refresh_token_expire_days),
        settings=settings,
    )


def decode_token(
    token: str,
    expected_type: TokenType,
    settings: Settings,
) -> UUID:
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
            options={"require": ["sub", "type", "exp"]},
        )
    except jwt.PyJWTError as error:
        raise InvalidTokenError("Token validation failed") from error

    if payload.get("type") != expected_type:
        raise InvalidTokenError("Unexpected token type")

    try:
        return UUID(str(payload["sub"]))
    except ValueError as error:
        raise InvalidTokenError("Invalid subject claim") from error
