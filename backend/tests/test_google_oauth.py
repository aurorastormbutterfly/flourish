from pathlib import Path
from urllib.parse import parse_qs, urlparse

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import inspect, select

from app.config import Settings
from app.core.google_oauth import (
    OAUTH_STATE_COOKIE_NAME,
    GoogleIdentity,
    GoogleOAuthError,
)
from app.core.security import REFRESH_COOKIE_NAME
from app.db.base import Base
from app.db.session import create_db_engine
from app.factory import create_app
from app.models.oauth_account import OAuthAccount
from app.models.user import User

from tests.conftest import TEST_JWT_SECRET

BACKEND_ROOT = Path(__file__).resolve().parents[1]


class FakeGoogleOAuthClient:
    def __init__(
        self,
        identity: GoogleIdentity | None = None,
        error: Exception | None = None,
    ) -> None:
        self.identity = identity
        self.error = error
        self.received_codes: list[str] = []

    def exchange_code_for_identity(
        self, code: str, settings: Settings
    ) -> GoogleIdentity:
        self.received_codes.append(code)
        if self.error is not None:
            raise self.error
        assert self.identity is not None
        return self.identity


def _build_google_client(
    tmp_path: Path,
    fake_google_client: FakeGoogleOAuthClient | None = None,
    *,
    configured: bool = True,
) -> TestClient:
    settings = Settings(
        database_url=f"sqlite:///{tmp_path / 'google_oauth.db'}",
        cors_origins="http://localhost:3000",
        frontend_url="http://localhost:3000",
        jwt_secret_key=TEST_JWT_SECRET,
        cookie_secure=False,
        google_client_id="test-google-client-id" if configured else None,
        google_client_secret="test-google-client-secret" if configured else None,
        google_redirect_uri="http://localhost:8000/api/v1/auth/google/callback",
    )
    app = create_app(settings, google_oauth_client=fake_google_client)
    Base.metadata.create_all(bind=app.state.db_engine)
    return TestClient(app)


def _start_and_extract_state(client: TestClient) -> str:
    start_response = client.get(
        "/api/v1/auth/google/start", follow_redirects=False
    )
    assert start_response.status_code == 302
    redirect_url = urlparse(start_response.headers["location"])
    query_params = parse_qs(redirect_url.query)
    return query_params["state"][0]


class TestGoogleOAuthStart:
    def test_google_start_returns_503_when_not_configured(
        self,
        tmp_path: Path,
    ) -> None:
        with _build_google_client(tmp_path, configured=False) as client:
            response = client.get(
                "/api/v1/auth/google/start", follow_redirects=False
            )

        assert response.status_code == 503

    def test_google_start_redirects_to_google_and_sets_httponly_state_cookie(
        self,
        tmp_path: Path,
    ) -> None:
        with _build_google_client(tmp_path) as client:
            response = client.get(
                "/api/v1/auth/google/start", follow_redirects=False
            )

        assert response.status_code == 302
        redirect_url = urlparse(response.headers["location"])
        assert redirect_url.scheme == "https"
        assert redirect_url.netloc == "accounts.google.com"
        assert redirect_url.path == "/o/oauth2/v2/auth"

        query = parse_qs(redirect_url.query)
        assert query["client_id"] == ["test-google-client-id"]
        assert query["redirect_uri"] == [
            "http://localhost:8000/api/v1/auth/google/callback"
        ]
        assert query["response_type"] == ["code"]
        assert "openid" in query["scope"][0]
        assert len(query["state"][0]) >= 32

        set_cookie = response.headers.get("set-cookie", "")
        assert f"{OAUTH_STATE_COOKIE_NAME}=" in set_cookie
        assert "HttpOnly" in set_cookie
        assert "SameSite=lax" in set_cookie


class TestGoogleOAuthCallbackSuccess:
    def test_google_callback_creates_oauth_user_and_sets_refresh_cookie(
        self,
        tmp_path: Path,
    ) -> None:
        fake_google = FakeGoogleOAuthClient(
            identity=GoogleIdentity(
                subject="google-sub-001",
                email="Google-User@Example.com",
                email_verified=True,
                full_name="Test User",
            )
        )

        with _build_google_client(tmp_path, fake_google_client=fake_google) as client:
            state = _start_and_extract_state(client)

            callback_response = client.get(
                "/api/v1/auth/google/callback",
                params={"code": "google-auth-code", "state": state},
                follow_redirects=False,
            )

            assert callback_response.status_code == 302
            assert (
                callback_response.headers["location"]
                == "http://localhost:3000/checkin"
            )
            assert fake_google.received_codes == ["google-auth-code"]
            assert REFRESH_COOKIE_NAME in client.cookies

            refresh_response = client.post("/api/v1/auth/refresh")
            assert refresh_response.status_code == 200
            assert refresh_response.json()["user"]["email"] == "google-user@example.com"
            assert refresh_response.json()["user"]["full_name"] == "Test User"

            with client.app.state.session_factory() as session:
                users = list(session.scalars(select(User)))
                oauth_links = list(session.scalars(select(OAuthAccount)))
                assert len(users) == 1
                assert users[0].hashed_password is None
                assert len(oauth_links) == 1
                assert oauth_links[0].provider == "google"
                assert oauth_links[0].provider_user_id == "google-sub-001"

    def test_google_callback_links_existing_user_by_verified_email(
        self,
        tmp_path: Path,
    ) -> None:
        fake_google = FakeGoogleOAuthClient(
            identity=GoogleIdentity(
                subject="google-sub-existing",
                email="test-user@example.com",
                email_verified=True,
                full_name="Test User",
            )
        )

        with _build_google_client(tmp_path, fake_google_client=fake_google) as client:
            register_response = client.post(
                "/api/v1/auth/register",
                json={
                    "email": "test-user@example.com",
                    "password": "test-password-123",
                },
            )
            original_user_id = register_response.json()["user"]["id"]
            client.cookies.clear()

            state = _start_and_extract_state(client)
            callback_response = client.get(
                "/api/v1/auth/google/callback",
                params={"code": "link-code", "state": state},
                follow_redirects=False,
            )

            assert callback_response.status_code == 302
            assert (
                callback_response.headers["location"]
                == "http://localhost:3000/checkin"
            )

            refresh_response = client.post("/api/v1/auth/refresh")
            assert refresh_response.status_code == 200
            assert refresh_response.json()["user"]["id"] == original_user_id
            assert refresh_response.json()["user"]["full_name"] == "Test User"

    def test_google_callback_reuses_linked_account_even_if_google_email_changes(
        self,
        tmp_path: Path,
    ) -> None:
        fake_google = FakeGoogleOAuthClient(
            identity=GoogleIdentity(
                subject="google-sub-stable",
                email="original-email@example.com",
                email_verified=True,
                full_name="Test User",
            )
        )

        with _build_google_client(tmp_path, fake_google_client=fake_google) as client:
            first_state = _start_and_extract_state(client)
            client.get(
                "/api/v1/auth/google/callback",
                params={"code": "first-code", "state": first_state},
                follow_redirects=False,
            )
            first_user_id = client.post("/api/v1/auth/refresh").json()["user"]["id"]
            client.cookies.clear()

            fake_google.identity = GoogleIdentity(
                subject="google-sub-stable",
                email="changed-email@example.com",
                email_verified=True,
                full_name="Test User",
            )
            second_state = _start_and_extract_state(client)
            client.get(
                "/api/v1/auth/google/callback",
                params={"code": "second-code", "state": second_state},
                follow_redirects=False,
            )
            second_user_id = client.post("/api/v1/auth/refresh").json()["user"]["id"]

            assert second_user_id == first_user_id


class TestGoogleOAuthCallbackErrors:
    def test_google_callback_rejects_missing_or_mismatched_state(
        self,
        tmp_path: Path,
    ) -> None:
        fake_google = FakeGoogleOAuthClient(
            identity=GoogleIdentity(
                subject="google-sub-002",
                email="test-user@example.com",
                email_verified=True,
                full_name="Test User",
            )
        )

        with _build_google_client(tmp_path, fake_google_client=fake_google) as client:
            _start_and_extract_state(client)

            response = client.get(
                "/api/v1/auth/google/callback",
                params={"code": "some-code", "state": "wrong-state-value"},
                follow_redirects=False,
            )

            assert response.status_code == 302
            assert (
                response.headers["location"]
                == "http://localhost:3000/login?error=google_state_invalid"
            )
            assert REFRESH_COOKIE_NAME not in client.cookies
            assert fake_google.received_codes == []

    def test_google_callback_handles_user_cancelled_consent(
        self,
        tmp_path: Path,
    ) -> None:
        with _build_google_client(tmp_path) as client:
            response = client.get(
                "/api/v1/auth/google/callback",
                params={"error": "access_denied"},
                follow_redirects=False,
            )

        assert response.status_code == 302
        assert (
            response.headers["location"]
            == "http://localhost:3000/login?error=google_cancelled"
        )

    def test_google_callback_rejects_unverified_email_and_exchange_errors(
        self,
        tmp_path: Path,
    ) -> None:
        unverified_google = FakeGoogleOAuthClient(
            identity=GoogleIdentity(
                subject="google-sub-unverified",
                email="unverified@example.com",
                email_verified=False,
                full_name="Test User",
            )
        )

        with _build_google_client(
            tmp_path, fake_google_client=unverified_google
        ) as client:
            state = _start_and_extract_state(client)
            response = client.get(
                "/api/v1/auth/google/callback",
                params={"code": "unverified-code", "state": state},
                follow_redirects=False,
            )
            assert response.status_code == 302
            assert (
                response.headers["location"]
                == "http://localhost:3000/login?error=google_auth_failed"
            )
            assert REFRESH_COOKIE_NAME not in client.cookies

        failing_google = FakeGoogleOAuthClient(
            error=GoogleOAuthError("Invalid token response")
        )
        with _build_google_client(
            tmp_path, fake_google_client=failing_google
        ) as client:
            state = _start_and_extract_state(client)
            response = client.get(
                "/api/v1/auth/google/callback",
                params={"code": "bad-code", "state": state},
                follow_redirects=False,
            )
            assert response.status_code == 302
            assert (
                response.headers["location"]
                == "http://localhost:3000/login?error=google_auth_failed"
            )


class TestOAuthAccountsMigration:
    def test_alembic_migration_creates_and_drops_oauth_accounts_table(
        self,
        tmp_path: Path,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        database_url = f"sqlite:///{tmp_path / 'alembic_oauth.db'}"
        monkeypatch.setenv("DATABASE_URL", database_url)

        alembic_config = Config(str(BACKEND_ROOT / "alembic.ini"))
        alembic_config.set_main_option(
            "script_location", str(BACKEND_ROOT / "migrations")
        )

        command.upgrade(alembic_config, "head")

        engine = create_db_engine(database_url)
        inspector = inspect(engine)
        assert "oauth_accounts" in inspector.get_table_names()
        column_names = {
            column["name"] for column in inspector.get_columns("oauth_accounts")
        }
        assert column_names == {
            "id",
            "user_id",
            "provider",
            "provider_user_id",
            "created_at",
        }
        engine.dispose()

        command.downgrade(alembic_config, "0001_create_users_table")

        engine = create_db_engine(database_url)
        tables_after_downgrade = inspect(engine).get_table_names()
        assert "users" in tables_after_downgrade
        assert "oauth_accounts" not in tables_after_downgrade
        engine.dispose()
