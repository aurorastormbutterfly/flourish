from dataclasses import dataclass
from typing import Protocol
from urllib.parse import urlencode

import httpx
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token

from app.config import Settings

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
OAUTH_STATE_COOKIE_NAME = "flourish_oauth_state"
OAUTH_STATE_COOKIE_PATH = "/api/v1/auth/google"
OAUTH_STATE_MAX_AGE_SECONDS = 600


class GoogleOAuthError(Exception):
    """Raised when exchanging or verifying a Google OAuth token fails."""


@dataclass(frozen=True)
class GoogleIdentity:
    subject: str
    email: str
    email_verified: bool
    full_name: str | None


class GoogleOAuthClientProtocol(Protocol):
    def exchange_code_for_identity(
        self,
        code: str,
        settings: Settings,
    ) -> GoogleIdentity: ...


def build_google_authorisation_url(settings: Settings, state: str) -> str:
    params = urlencode(
        {
            "client_id": settings.google_client_id or "",
            "redirect_uri": settings.google_redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "state": state,
            "prompt": "select_account",
        }
    )
    return f"{GOOGLE_AUTH_URL}?{params}"


class GoogleOAuthClient:
    """Exchanges Google OAuth authorisation codes and verifies signed OIDC ID tokens."""

    def exchange_code_for_identity(
        self,
        code: str,
        settings: Settings,
    ) -> GoogleIdentity:
        if not settings.google_oauth_enabled:
            raise GoogleOAuthError("Google OAuth is not configured")

        try:
            with httpx.Client(timeout=10.0) as http_client:
                token_response = http_client.post(
                    GOOGLE_TOKEN_URL,
                    data={
                        "code": code,
                        "client_id": settings.google_client_id,
                        "client_secret": settings.google_client_secret,
                        "redirect_uri": settings.google_redirect_uri,
                        "grant_type": "authorization_code",
                    },
                )
        except httpx.HTTPError as error:
            raise GoogleOAuthError("Failed to contact Google token endpoint") from error

        if token_response.status_code != 200:
            raise GoogleOAuthError("Google rejected the authorisation code")

        token_payload = token_response.json()
        raw_id_token = token_payload.get("id_token")
        if not isinstance(raw_id_token, str) or not raw_id_token:
            raise GoogleOAuthError("Google token response did not include an id_token")

        try:
            claims = google_id_token.verify_oauth2_token(
                raw_id_token,
                google_requests.Request(),
                audience=settings.google_client_id,
            )
        except ValueError as error:
            raise GoogleOAuthError("Google ID token verification failed") from error

        subject = claims.get("sub")
        email = claims.get("email")
        if not isinstance(subject, str) or not isinstance(email, str):
            raise GoogleOAuthError("Google ID token is missing required claims")

        raw_name = claims.get("name")
        full_name = raw_name.strip() if isinstance(raw_name, str) and raw_name.strip() else None

        return GoogleIdentity(
            subject=subject,
            email=email,
            email_verified=bool(claims.get("email_verified")),
            full_name=full_name,
        )
