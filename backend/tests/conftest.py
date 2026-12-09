from collections.abc import Iterator
from pathlib import Path

import pytest
from app.config import Settings
from app.db.base import Base
from app.factory import create_app
from fastapi.testclient import TestClient

TEST_JWT_SECRET = "test-only-jwt-secret-key-at-least-thirty-two-bytes-long-0001"


def _register_and_get_headers(
    client: TestClient,
    email: str = "test-user@example.com",
) -> dict[str, str]:
    response = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "test-password-123"},
    )
    assert response.status_code == 201
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(autouse=True)
def default_test_jwt_secret(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("JWT_SECRET_KEY", TEST_JWT_SECRET)


@pytest.fixture
def test_settings(tmp_path: Path) -> Settings:
    database_url = f"sqlite:///{tmp_path / 'test_flourish.db'}"
    return Settings(
        database_url=database_url,
        cors_origins="http://localhost:3000",
        jwt_secret_key=TEST_JWT_SECRET,
        cookie_secure=False,
    )


@pytest.fixture
def client(test_settings: Settings) -> Iterator[TestClient]:
    app = create_app(test_settings)
    Base.metadata.create_all(bind=app.state.db_engine)

    with TestClient(app) as test_client:
        yield test_client
