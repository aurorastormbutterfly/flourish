from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import hash_password, verify_password
from app.models.user import User
from app.schemas.auth import RegisterRequest


class EmailAlreadyRegisteredError(Exception):
    """Raised when attempting to register an email address that already exists."""


def normalise_email(email: str) -> str:
    return email.strip().lower()


def get_user_by_email(db: Session, email: str) -> User | None:
    normalised = normalise_email(email)
    statement = select(User).where(User.email == normalised)
    return db.scalar(statement)


def get_user_by_id(db: Session, user_id: UUID) -> User | None:
    return db.get(User, user_id)


def register_user(db: Session, payload: RegisterRequest) -> User:
    normalised_email = normalise_email(str(payload.email))
    existing_user = get_user_by_email(db, normalised_email)
    if existing_user is not None:
        raise EmailAlreadyRegisteredError("An account with this email already exists")

    new_user = User(
        email=normalised_email,
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name,
    )
    db.add(new_user)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise EmailAlreadyRegisteredError(
            "An account with this email already exists"
        ) from error

    db.refresh(new_user)
    return new_user


def authenticate_user(db: Session, email: str, password: str) -> User | None:
    user = get_user_by_email(db, email)
    hashed_password = user.hashed_password if user is not None else None
    password_matches = verify_password(password, hashed_password)
    if user is None or not password_matches:
        return None
    return user
