import json
from typing import Any

import httpx
import pytest
from botocore.exceptions import ClientError
from pydantic import BaseModel, Field

from app.ai.base import (
    AIProviderUnavailableError,
    AIResponseFormatError,
    parse_structured_json,
)
from app.ai.bedrock_provider import BedrockProvider
from app.ai.factory import create_llm_provider
from app.ai.ollama_provider import OllamaProvider
from app.config import Settings

from tests.conftest import TEST_JWT_SECRET


class NoteSample(BaseModel):
    label: str
    score: int | None = Field(default=None, ge=1, le=10)


class FakeBedrockClient:
    def __init__(
        self,
        response: dict[str, Any] | None = None,
        error: Exception | None = None,
    ) -> None:
        self.response = response
        self.error = error
        self.last_request: dict[str, Any] | None = None

    def converse(self, **kwargs: Any) -> dict[str, Any]:
        self.last_request = kwargs
        if self.error is not None:
            raise self.error
        assert self.response is not None
        return self.response


class TestStructuredJsonParsing:
    def test_parse_structured_json_strips_markdown_code_fence(self) -> None:
        fenced_reply = '```json\n{"label": "valid_value", "score": 7}\n```'

        parsed = parse_structured_json(fenced_reply, NoteSample)

        assert parsed.label == "valid_value"
        assert parsed.score == 7

    def test_parse_structured_json_rejects_empty_payloads(self) -> None:
        with pytest.raises(AIResponseFormatError, match="empty response"):
            parse_structured_json(" ", NoteSample)

    def test_parse_structured_json_rejects_invalid_payloads(self) -> None:
        # Tests valid JSON that violates Pydantic field constraints (15 > 10)
        with pytest.raises(AIResponseFormatError, match="NoteSample"):
            parse_structured_json('{"label": "valid_value", "score": 15}', NoteSample)


class TestOllamaProvider:
    def test_ollama_provider_sends_schema_and_parses_response(self) -> None:
        captured_payload: dict[str, Any] = {}

        def handle_request(request: httpx.Request) -> httpx.Response:
            assert str(request.url) == "http://ollama.local:11434/api/chat"
            captured_payload.update(json.loads(request.content.decode("utf-8")))
            return httpx.Response(
                200,
                json={
                    "message": {
                        "role": "assistant",
                        "content": '{"label": "valid_value", "score": null}',
                    }
                },
            )

        provider = OllamaProvider(
            base_url="http://ollama.local:11434",
            model="mistral",
            transport=httpx.MockTransport(handle_request),
        )

        result = provider.generate_structured(
            system_prompt="Extract structured check-in details from the user note.",
            user_prompt="User-supplied update about their day.",
            response_model=NoteSample,
        )

        assert result.label == "valid_value"
        assert result.score is None
        assert captured_payload["model"] == "mistral"
        assert captured_payload["stream"] is False
        assert captured_payload["format"] == NoteSample.model_json_schema()
        assert "label" in captured_payload["messages"][0]["content"]

    def test_ollama_provider_raises_unavailable_on_http_error(self) -> None:
        def handle_error(_request: httpx.Request) -> httpx.Response:
            return httpx.Response(503, text="Service unavailable")

        provider = OllamaProvider(
            base_url="http://ollama.local:11434",
            model="mistral",
            transport=httpx.MockTransport(handle_error),
        )

        with pytest.raises(AIProviderUnavailableError, match="503"):
            provider.generate_structured(
                system_prompt="Extract details.",
                user_prompt="A note about the user's day.",
                response_model=NoteSample,
            )

    def test_ollama_provider_raises_unavailable_on_timeout(self) -> None:
        def handle_timeout(request: httpx.Request) -> httpx.Response:
            raise httpx.ReadTimeout("Timed out waiting for Ollama", request=request)

        provider = OllamaProvider(
            base_url="http://ollama.local:11434",
            model="mistral",
            transport=httpx.MockTransport(handle_timeout),
        )

        with pytest.raises(
            AIProviderUnavailableError, match="Timed out waiting for Ollama"
        ):
            provider.generate_structured(
                system_prompt="Extract details.",
                user_prompt="A note about the user's day.",
                response_model=NoteSample,
            )


class TestBedrockProvider:
    def test_bedrock_provider_calls_converse_and_parses_response(self) -> None:
        fake_client = FakeBedrockClient(
            response={
                "output": {
                    "message": {
                        "role": "assistant",
                        "content": [{"text": '{"label": "valid_value", "score": 8}'}],
                    }
                }
            }
        )
        provider = BedrockProvider(
            region_name="test-region",
            model_id="test-model",
            bedrock_client=fake_client,
        )

        result = provider.generate_structured(
            system_prompt="Extract structured check-in details from the user note.",
            user_prompt="User-supplied update about their day.",
            response_model=NoteSample,
        )

        assert result.label == "valid_value"
        assert result.score == 8
        assert fake_client.last_request is not None
        assert fake_client.last_request["modelId"] == "test-model"
        assert "label" in fake_client.last_request["system"][0]["text"]

    def test_bedrock_provider_raises_unavailable_on_client_error(self) -> None:
        bedrock_error = ClientError(
            error_response={
                "Error": {"Code": "ThrottlingException", "Message": "Too many requests"}
            },
            operation_name="Converse",
        )
        fake_client = FakeBedrockClient(error=bedrock_error)
        provider = BedrockProvider(
            region_name="test-region",
            model_id="test-model",
            bedrock_client=fake_client,
        )

        with pytest.raises(AIProviderUnavailableError, match="ThrottlingException"):
            provider.generate_structured(
                system_prompt="Extract details.",
                user_prompt="User-supplied update about their day.",
                response_model=NoteSample,
            )


class TestProviderFactory:
    def test_factory_returns_provider_matching_settings(self) -> None:
        ollama_settings = Settings(
            jwt_secret_key=TEST_JWT_SECRET,
            llm_provider="ollama",
        )
        bedrock_settings = Settings(
            jwt_secret_key=TEST_JWT_SECRET,
            llm_provider="bedrock",
        )

        assert isinstance(create_llm_provider(ollama_settings), OllamaProvider)
        assert isinstance(create_llm_provider(bedrock_settings), BedrockProvider)
