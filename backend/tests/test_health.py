from fastapi.testclient import TestClient

from app.config import Settings
from app.factory import create_app

from tests.conftest import TEST_JWT_SECRET


class TestHealthEndpoint:
    def test_health_endpoint_returns_ok(self) -> None:
        app = create_app(
            Settings(
                cors_origins="http://localhost:3000",
                jwt_secret_key=TEST_JWT_SECRET,
            )
        )
        client = TestClient(app)

        response = client.get("/health")

        assert response.status_code == 200
        assert response.json() == {"status": "ok", "service": "flourish-api"}


class TestCorsAndOriginGuard:
    def test_cors_allows_configured_frontend_origin(self) -> None:
        app = create_app(
            Settings(
                cors_origins="http://localhost:3000,http://127.0.0.1:3000",
                jwt_secret_key=TEST_JWT_SECRET,
            )
        )
        client = TestClient(app)

        response = client.get("/health", headers={"Origin": "http://localhost:3000"})

        assert response.status_code == 200
        assert (
            response.headers.get("access-control-allow-origin")
            == "http://localhost:3000"
        )
        assert response.headers.get("access-control-allow-credentials") == "true"

    def test_cors_blocks_unconfigured_origin(self) -> None:
        app = create_app(
            Settings(
                cors_origins="http://localhost:3000",
                jwt_secret_key=TEST_JWT_SECRET,
            )
        )
        client = TestClient(app)

        response = client.get(
            "/health", headers={"Origin": "https://untrusted.example"}
        )

        assert response.status_code == 200
        assert "access-control-allow-origin" not in response.headers

    def test_settings_parses_comma_separated_cors_origins(self) -> None:
        settings = Settings(
            cors_origins=" http://localhost:3000 , http://127.0.0.1:3000 , ",
            jwt_secret_key=TEST_JWT_SECRET,
        )

        assert settings.cors_origin_list == [
            "http://localhost:3000",
            "http://127.0.0.1:3000",
        ]

    def test_origin_verify_secret_blocks_direct_api_requests_and_allows_cloudfront(
        self,
    ) -> None:
        app = create_app(
            Settings(
                cors_origins="http://localhost:3000",
                jwt_secret_key=TEST_JWT_SECRET,
                origin_verify_secret="expected-cloudfront-secret",
            )
        )
        client = TestClient(app)

        blocked_missing = client.get("/api/v1/auth/me")
        blocked_wrong = client.get(
            "/api/v1/auth/me",
            headers={"X-Origin-Verify": "wrong-secret"},
        )
        allowed_health = client.get("/health")
        allowed_with_header = client.get(
            "/api/v1/auth/me",
            headers={"X-Origin-Verify": "expected-cloudfront-secret"},
        )

        assert blocked_missing.status_code == 403
        assert blocked_wrong.status_code == 403
        assert allowed_health.status_code == 200
        # Reaches auth dependency (401 without Bearer token) rather than 403
        assert allowed_with_header.status_code == 401
