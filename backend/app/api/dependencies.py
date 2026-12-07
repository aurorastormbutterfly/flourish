from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.ai.base import LLMProviderProtocol
from app.config import Settings
from app.core.google_oauth import GoogleOAuthClientProtocol
from app.core.security import InvalidTokenError, decode_token
from app.db.session import get_db
from app.models.user import User
from app.services.auth_service import get_user_by_id

bearer_scheme = HTTPBearer(auto_error=False)


def get_settings(request: Request) -> Settings:
    return request.app.state.settings


def get_google_oauth_client(request: Request) -> GoogleOAuthClientProtocol:
    return request.app.state.google_oauth_client


def get_llm_provider(request: Request) -> LLMProviderProtocol:
    return request.app.state.llm_provider


def _unauthorized_exception(detail: str = "Not authenticated") -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise _unauthorized_exception()

    try:
        user_id = decode_token(
            token=credentials.credentials,
            expected_type="access",
            settings=settings,
        )
    except InvalidTokenError as error:
        raise _unauthorized_exception("Invalid or expired token") from error

    user = get_user_by_id(db, user_id)
    if user is None:
        raise _unauthorized_exception("Invalid or expired token")

    return user
