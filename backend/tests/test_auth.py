from datetime import UTC, datetime, timedelta

import jwt
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import Settings, load_settings
from app.core.security import REFRESH_COOKIE_NAME, create_refresh_token
from app.models.user import User


class TestJwtSettings:
    def test_settings_requires_jwt_secret_key(
        self,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        monkeypatch.delenv("JWT_SECRET_KEY", raising=False)

        with pytest.raises(ValidationError):
            load_settings(env_file=None)

    def test_settings_rejects_short_jwt_secret_key(
        self,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        monkeypatch.setenv("JWT_SECRET_KEY", "too-short")

        with pytest.raises(ValidationError):
            load_settings(env_file=None)


class TestRegisterEndpoint:
    def test_register_creates_user_and_returns_201(
        self,
        client: TestClient,
    ) -> None:
        response = client.post(
            "/api/v1/auth/register",
            json={
                "email": "  Test-User@Example.com ",
                "password": "test-password-123",
                "full_name": "Test User",
            },
        )

        assert response.status_code == 201

    def test_register_normalizes_email_and_returns_public_user_profile(
        self,
        client: TestClient,
    ) -> None:
        response = client.post(
            "/api/v1/auth/register",
            json={
                "email": "  Test-User@Example.com ",
                "password": "test-password-123",
                "full_name": "Test User",
            },
        )

        body = response.json()
        assert body["user"]["email"] == "test-user@example.com"
        assert body["user"]["full_name"] == "Test User"
        assert "hashed_password" not in body["user"]
        assert "password" not in body["user"]

    def test_register_response_includes_bearer_access_token(
        self,
        client: TestClient,
    ) -> None:
        response = client.post(
            "/api/v1/auth/register",
            json={
                "email": "test-user@example.com",
                "password": "test-password-123",
                "full_name": "Test User",
            },
        )

        body = response.json()
        assert body["token_type"] == "bearer"
        assert isinstance(body["access_token"], str)

    def test_register_sets_refresh_cookie_with_expected_security_flags(
        self,
        client: TestClient,
    ) -> None:
        response = client.post(
            "/api/v1/auth/register",
            json={
                "email": "test-user@example.com",
                "password": "test-password-123",
                "full_name": "Test User",
            },
        )

        set_cookie_header = response.headers.get("set-cookie", "")
        assert f"{REFRESH_COOKIE_NAME}=" in set_cookie_header
        assert "HttpOnly" in set_cookie_header
        assert "SameSite=lax" in set_cookie_header
        assert "Path=/api/v1/auth" in set_cookie_header

    def test_register_rejects_duplicate_email_case_insensitively(
        self,
        client: TestClient,
    ) -> None:
        first_response = client.post(
            "/api/v1/auth/register",
            json={
                "email": "duplicate-user@example.com",
                "password": "test-password-123",
            },
        )
        assert first_response.status_code == 201

        duplicate_response = client.post(
            "/api/v1/auth/register",
            json={
                "email": "DUPLICATE-USER@example.com",
                "password": "different-password-456",
            },
        )
        assert duplicate_response.status_code == 409

    def test_register_rejects_password_shorter_than_eight_characters(
        self,
        client: TestClient,
    ) -> None:
        response = client.post(
            "/api/v1/auth/register",
            json={"email": "test-user@example.com", "password": "short"},
        )
        assert response.status_code == 422


class TestLoginEndpoint:
    def test_login_succeeds_with_valid_credentials(self, client: TestClient) -> None:
        client.post(
            "/api/v1/auth/register",
            json={
                "email": "test-user@example.com",
                "password": "valid-password-123",
            },
        )
        client.cookies.clear()

        response = client.post(
            "/api/v1/auth/login",
            json={
                "email": "TEST-USER@example.com",
                "password": "valid-password-123",
            },
        )

        assert response.status_code == 200
        body = response.json()
        assert body["token_type"] == "bearer"
        assert body["user"]["email"] == "test-user@example.com"
        assert REFRESH_COOKIE_NAME in client.cookies

    def test_login_rejects_wrong_password_and_unknown_email_identically(
        self,
        client: TestClient,
    ) -> None:
        client.post(
            "/api/v1/auth/register",
            json={
                "email": "registered-user@example.com",
                "password": "correct-password-123",
            },
        )

        wrong_password = client.post(
            "/api/v1/auth/login",
            json={
                "email": "registered-user@example.com",
                "password": "wrong-password-123",
            },
        )
        unknown_email = client.post(
            "/api/v1/auth/login",
            json={
                "email": "unregistered-user@example.com",
                "password": "wrong-password-123",
            },
        )

        assert wrong_password.status_code == 401
        assert unknown_email.status_code == 401
        assert wrong_password.json() == unknown_email.json()

    def test_login_rejects_oauth_only_account_without_password(
        self,
        client: TestClient,
    ) -> None:
        with client.app.state.session_factory() as session:
            session.add(User(email="oauth-user@example.com", hashed_password=None))
            session.commit()

        response = client.post(
            "/api/v1/auth/login",
            json={
                "email": "oauth-user@example.com",
                "password": "test-password-123",
            },
        )

        assert response.status_code == 401
        assert response.json()["detail"] == "Invalid email or password"


class TestCurrentUserEndpoint:
    def test_auth_me_endpoint_returns_authenticated_user_profile(
        self,
        client: TestClient,
    ) -> None:
        register_response = client.post(
            "/api/v1/auth/register",
            json={
                "email": "test-user@example.com",
                "password": "test-password-123",
                "full_name": "Test User",
            },
        )
        access_token = register_response.json()["access_token"]

        me_response = client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {access_token}"},
        )

        assert me_response.status_code == 200
        assert me_response.json()["email"] == "test-user@example.com"
        assert me_response.json()["full_name"] == "Test User"

    def test_auth_me_endpoint_rejects_missing_bearer_token(
        self,
        client: TestClient,
    ) -> None:
        assert client.get("/api/v1/auth/me").status_code == 401

    def test_auth_me_endpoint_rejects_malformed_bearer_token(
        self,
        client: TestClient,
    ) -> None:
        assert (
            client.get(
                "/api/v1/auth/me", headers={"Authorization": "Bearer not-a-jwt"}
            ).status_code
            == 401
        )

    def test_auth_me_endpoint_rejects_token_signed_with_wrong_secret(
        self,
        client: TestClient,
        test_settings: Settings,
    ) -> None:

        wrong_secret_token = jwt.encode(
            {
                "sub": "00000000-0000-0000-0000-000000000001",
                "type": "access",
                "exp": datetime.now(UTC) + timedelta(minutes=15),
            },
            "wrong-secret-key-at-least-thirty-two-bytes-long-0000",
            algorithm=test_settings.jwt_algorithm,
        )
        assert (
            client.get(
                "/api/v1/auth/me",
                headers={"Authorization": f"Bearer {wrong_secret_token}"},
            ).status_code
            == 401
        )

    def test_auth_me_endpoint_rejects_expired_access_token(
        self,
        client: TestClient,
        test_settings: Settings,
    ) -> None:
        register_response = client.post(
            "/api/v1/auth/register",
            json={
                "email": "test-user@example.com",
                "password": "test-password-123",
            },
        )
        user_id = register_response.json()["user"]["id"]

        expired_token = jwt.encode(
            {
                "sub": user_id,
                "type": "access",
                "exp": datetime.now(UTC) - timedelta(seconds=5),
            },
            test_settings.jwt_secret_key,
            algorithm=test_settings.jwt_algorithm,
        )

        response = client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {expired_token}"},
        )
        assert response.status_code == 401

    def test_auth_me_endpoint_rejects_refresh_token_sent_as_bearer_token(
        self,
        client: TestClient,
        test_settings: Settings,
    ) -> None:
        register_response = client.post(
            "/api/v1/auth/register",
            json={
                "email": "test-user@example.com",
                "password": "test-password-123",
            },
        )
        user_id = register_response.json()["user"]["id"]
        refresh_token = create_refresh_token(user_id, test_settings)

        response = client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {refresh_token}"},
        )
        assert response.status_code == 401


class TestRefreshAndLogoutEndpoints:
    def test_refresh_issues_fresh_access_token_from_cookie(
        self,
        client: TestClient,
    ) -> None:
        client.post(
            "/api/v1/auth/register",
            json={
                "email": "test-user@example.com",
                "password": "test-password-123",
            },
        )

        refresh_response = client.post("/api/v1/auth/refresh")
        assert refresh_response.status_code == 200

        new_access_token = refresh_response.json()["access_token"]
        me_response = client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {new_access_token}"},
        )
        assert me_response.status_code == 200
        assert me_response.json()["email"] == "test-user@example.com"

    def test_refresh_rejects_missing_or_corrupt_cookie(
        self,
        client: TestClient,
    ) -> None:
        assert client.post("/api/v1/auth/refresh").status_code == 401

        client.cookies.set(REFRESH_COOKIE_NAME, "corrupt-token", path="/api/v1/auth")
        assert client.post("/api/v1/auth/refresh").status_code == 401

    def test_logout_clears_refresh_cookie(self, client: TestClient) -> None:
        client.post(
            "/api/v1/auth/register",
            json={
                "email": "test-user@example.com",
                "password": "test-password-123",
            },
        )

        logout_response = client.post("/api/v1/auth/logout")
        assert logout_response.status_code == 204

        refresh_after_logout = client.post("/api/v1/auth/refresh")
        assert refresh_after_logout.status_code == 401
