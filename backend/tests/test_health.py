from fastapi.testclient import TestClient

from app.config import Settings
from app.factory import create_app
from tests.conftest import TEST_JWT_SECRET


def test_health_endpoint_returns_ok() -> None:
    app = create_app(
        Settings(cors_origins="http://localhost:3000", jwt_secret_key=TEST_JWT_SECRET)
    )
    client = TestClient(app)

    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "flourish-api"}


def test_cors_allows_configured_frontend_origin() -> None:
    app = create_app(
        Settings(
            cors_origins="http://localhost:3000,http://127.0.0.1:3000",
            jwt_secret_key=TEST_JWT_SECRET,
        )
    )
    client = TestClient(app)

    response = client.get("/health", headers={"Origin": "http://localhost:3000"})

    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:3000"
    assert response.headers.get("access-control-allow-credentials") == "true"


def test_cors_blocks_unconfigured_origin() -> None:
    app = create_app(
        Settings(cors_origins="http://localhost:3000", jwt_secret_key=TEST_JWT_SECRET)
    )
    client = TestClient(app)

    response = client.get("/health", headers={"Origin": "https://untrusted.example"})

    assert response.status_code == 200
    assert "access-control-allow-origin" not in response.headers


def test_settings_parses_comma_separated_cors_origins() -> None:
    settings = Settings(
        cors_origins=" http://localhost:3000 , http://127.0.0.1:3000 , ",
        jwt_secret_key=TEST_JWT_SECRET,
    )

    assert settings.cors_origin_list == [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

