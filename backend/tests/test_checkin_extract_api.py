from collections.abc import Generator
from contextlib import contextmanager
from pathlib import Path

from fastapi.testclient import TestClient

from app.ai.base import AIProviderUnavailableError, AIResponseFormatError
from app.config import Settings
from app.db.base import Base
from app.factory import create_app
from app.schemas.extraction import FreeTextLLMOutput

from tests.conftest import TEST_JWT_SECRET
from tests.fakes import FakeLLMProvider


@contextmanager
def _build_extract_client(
    tmp_path: Path,
    fake_llm_provider: FakeLLMProvider,
) -> Generator[TestClient]:
    settings = Settings(
        database_url=f"sqlite:///{tmp_path / 'extract_api.db'}",
        cors_origins="http://localhost:3000",
        jwt_secret_key=TEST_JWT_SECRET,
        cookie_secure=False,
    )
    app = create_app(settings, llm_provider=fake_llm_provider)
    Base.metadata.create_all(bind=app.state.db_engine)
    with TestClient(app) as test_client:
        yield test_client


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


class TestExtractEndpointValidation:
    def test_extract_endpoint_rejects_unauthenticated_request(
        self,
        client: TestClient,
    ) -> None:
        response = client.post(
            "/api/v1/checkins/extract",
            json={"raw_text": "Had a migraine today."},
        )

        assert response.status_code == 401

    def test_extract_endpoint_rejects_blank_free_text_note(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client)

        response = client.post(
            "/api/v1/checkins/extract",
            headers=headers,
            json={"raw_text": "   "},
        )

        assert response.status_code == 422


class TestExtractEndpointResponses:
    def test_extract_endpoint_returns_review_draft_from_free_text_note(
        self,
        tmp_path: Path,
    ) -> None:
        fake_provider = FakeLLMProvider(
            output=FreeTextLLMOutput(
                episode_status="migraine",
                pain_severity=7,
                nausea=True,
                sleep_hours=5.5,
                water_litres=1.5,
            )
        )
        note_text = "Bad 7/10 migraine with nausea after 5.5h sleep, drank 1.5L water."

        with _build_extract_client(tmp_path, fake_provider) as extract_client:
            headers = _register_and_get_headers(extract_client)
            response = extract_client.post(
                "/api/v1/checkins/extract",
                headers=headers,
                json={"raw_text": note_text},
            )

        assert response.status_code == 200
        assert response.json() == {
            "raw_text": note_text,
            "episode_status": "migraine",
            "pain_severity": 7,
            "episode_details": {"nausea": True},
            "sleep_hours": 5.5,
            "cycle_day": None,
            "custom_fields": {"water_litres": 1.5},
            "untracked_factors": [],
        }

    def test_extract_endpoint_returns_503_when_ai_service_is_unavailable(
        self,
        tmp_path: Path,
    ) -> None:
        fake_provider = FakeLLMProvider(
            error=AIProviderUnavailableError("Ollama connection refused")
        )

        with _build_extract_client(tmp_path, fake_provider) as extract_client:
            headers = _register_and_get_headers(extract_client)
            response = extract_client.post(
                "/api/v1/checkins/extract",
                headers=headers,
                json={"raw_text": "Mild headache this morning."},
            )

        assert response.status_code == 503
        assert response.json()["detail"] == (
            "AI extraction service is currently unavailable. Please try again shortly."
        )

    def test_extract_endpoint_returns_502_when_ai_returns_malformed_response(
        self,
        tmp_path: Path,
    ) -> None:
        fake_provider = FakeLLMProvider(
            error=AIResponseFormatError("AI response did not match FreeTextLLMOutput")
        )

        with _build_extract_client(tmp_path, fake_provider) as extract_client:
            headers = _register_and_get_headers(extract_client)
            response = extract_client.post(
                "/api/v1/checkins/extract",
                headers=headers,
                json={"raw_text": "Mild headache this morning."},
            )

        assert response.status_code == 502
        assert response.json()["detail"] == (
            "Could not understand the AI response for this note. "
            "Please try again or enter details manually."
        )


class TestFreeTextCheckInPersistence:
    def test_saving_free_text_checkin_preserves_source_and_original_note(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client)
        note_text = "Bad migraine after poor sleep, took sumatriptan."

        response = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "episode_status": "migraine",
                "pain_severity": 7,
                "raw_text": note_text,
                "source": "free_text",
            },
        )

        assert response.status_code == 201
        saved = response.json()
        assert saved["source"] == "free_text"
        assert saved["raw_text"] == note_text
