from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.google_oauth import GoogleIdentity
from app.core.security import hash_password, verify_password
from app.models.oauth_account import OAuthAccount
from app.models.user import User
from app.schemas.auth import RegisterRequest


class EmailAlreadyRegisteredError(Exception):
    """Raised when attempting to register an email address that already exists."""


class UnverifiedOAuthEmailError(Exception):
    """Raised when an OAuth provider returns an email address that is not verified."""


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


def find_or_create_oauth_user(
    db: Session,
    provider: str,
    identity: GoogleIdentity,
) -> User:
    linked_account_query = select(OAuthAccount).where(
        OAuthAccount.provider == provider,
        OAuthAccount.provider_user_id == identity.subject,
    )
    existing_link = db.scalar(linked_account_query)
    if existing_link is not None:
        return existing_link.user

    if not identity.email_verified:
        raise UnverifiedOAuthEmailError("OAuth provider email is not verified")

    normalised_email = normalise_email(identity.email)
    user = get_user_by_email(db, normalised_email)

    if user is None:
        user = User(
            email=normalised_email,
            hashed_password=None,
            full_name=identity.full_name,
        )
        db.add(user)
        db.flush()
    elif user.full_name is None and identity.full_name is not None:
        user.full_name = identity.full_name

    oauth_link = OAuthAccount(
        user_id=user.id,
        provider=provider,
        provider_user_id=identity.subject,
    )
    db.add(oauth_link)
    db.commit()
    db.refresh(user)
    return user
