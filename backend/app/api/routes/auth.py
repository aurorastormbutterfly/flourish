import secrets

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from app.api.dependencies import (
    get_current_user,
    get_google_oauth_client,
    get_settings,
)
from app.config import Settings
from app.core.google_oauth import (
    OAUTH_STATE_COOKIE_NAME,
    OAUTH_STATE_COOKIE_PATH,
    OAUTH_STATE_MAX_AGE_SECONDS,
    GoogleOAuthClientProtocol,
    GoogleOAuthError,
    build_google_authorisation_url,
)
from app.core.security import (
    REFRESH_COOKIE_NAME,
    REFRESH_COOKIE_PATH,
    InvalidTokenError,
    create_access_token,
    create_refresh_token,
    decode_token,
)
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import AuthResponse, LoginRequest, RegisterRequest, UserResponse
from app.services.auth_service import (
    EmailAlreadyRegisteredError,
    UnverifiedOAuthEmailError,
    authenticate_user,
    find_or_create_oauth_user,
    get_user_by_id,
    register_user,
)

SECONDS_PER_DAY = 60 * 60 * 24

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


def _set_refresh_cookie(
    response: Response,
    refresh_token: str,
    settings: Settings,
) -> None:
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path=REFRESH_COOKIE_PATH,
        max_age=settings.refresh_token_expire_days * SECONDS_PER_DAY,
    )


def _clear_oauth_state_cookie(response: Response, settings: Settings) -> None:
    response.delete_cookie(
        key=OAUTH_STATE_COOKIE_NAME,
        path=OAUTH_STATE_COOKIE_PATH,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )


def _redirect_to_login_error(
    error_code: str,
    settings: Settings,
) -> RedirectResponse:
    frontend_base = settings.frontend_url.rstrip("/")
    redirect = RedirectResponse(
        url=f"{frontend_base}/login?error={error_code}",
        status_code=status.HTTP_302_FOUND,
    )
    _clear_oauth_state_cookie(redirect, settings)
    return redirect


def _issue_session_response(
    user: User,
    response: Response,
    settings: Settings,
) -> AuthResponse:
    access_token = create_access_token(user.id, settings)
    refresh_token = create_refresh_token(user.id, settings)
    _set_refresh_cookie(response, refresh_token, settings)
    return AuthResponse(
        access_token=access_token,
        user=UserResponse.model_validate(user),
    )


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(
    payload: RegisterRequest,
    response: Response,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AuthResponse:
    try:
        user = register_user(db, payload)
    except EmailAlreadyRegisteredError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        ) from error

    return _issue_session_response(user, response, settings)


@router.post("/login", response_model=AuthResponse)
def login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AuthResponse:
    user = authenticate_user(db, str(payload.email), payload.password)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    return _issue_session_response(user, response, settings)


@router.post("/refresh", response_model=AuthResponse)
def refresh_session(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AuthResponse:
    refresh_token = request.cookies.get(REFRESH_COOKIE_NAME)
    if not refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token missing",
        )

    try:
        user_id = decode_token(
            token=refresh_token,
            expected_type="refresh",
            settings=settings,
        )
    except InvalidTokenError as error:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        ) from error

    user = get_user_by_id(db, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        )

    return _issue_session_response(user, response, settings)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    response: Response,
    settings: Settings = Depends(get_settings),
) -> Response:
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        path=REFRESH_COOKIE_PATH,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@router.get("/me", response_model=UserResponse)
def read_current_user(
    current_user: User = Depends(get_current_user),
) -> UserResponse:
    return UserResponse.model_validate(current_user)


@router.get("/google/start")
def start_google_sign_in(
    settings: Settings = Depends(get_settings),
) -> RedirectResponse:
    if not settings.google_oauth_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google sign-in is not configured",
        )

    state = secrets.token_urlsafe(32)
    authorisation_url = build_google_authorisation_url(settings, state)
    redirect = RedirectResponse(
        url=authorisation_url,
        status_code=status.HTTP_302_FOUND,
    )
    redirect.set_cookie(
        key=OAUTH_STATE_COOKIE_NAME,
        value=state,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path=OAUTH_STATE_COOKIE_PATH,
        max_age=OAUTH_STATE_MAX_AGE_SECONDS,
    )
    return redirect


@router.get("/google/callback")
def complete_google_sign_in(
    request: Request,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
    google_oauth_client: GoogleOAuthClientProtocol = Depends(get_google_oauth_client),
) -> RedirectResponse:
    if error == "access_denied":
        return _redirect_to_login_error("google_cancelled", settings)

    if error is not None or not code or not state:
        return _redirect_to_login_error("google_auth_failed", settings)

    expected_state = request.cookies.get(OAUTH_STATE_COOKIE_NAME)
    if not expected_state or not secrets.compare_digest(expected_state, state):
        return _redirect_to_login_error("google_state_invalid", settings)

    try:
        google_identity = google_oauth_client.exchange_code_for_identity(
            code, settings
        )
        user = find_or_create_oauth_user(db, "google", google_identity)
    except (GoogleOAuthError, UnverifiedOAuthEmailError):
        return _redirect_to_login_error("google_auth_failed", settings)

    frontend_base = settings.frontend_url.rstrip("/")
    redirect = RedirectResponse(
        url=f"{frontend_base}/dashboard",
        status_code=status.HTTP_302_FOUND,
    )
    _clear_oauth_state_cookie(redirect, settings)
    refresh_token = create_refresh_token(user.id, settings)
    _set_refresh_cookie(redirect, refresh_token, settings)
    return redirect
