from typing import Any

import httpx

from app.ai.base import (
    AIProviderUnavailableError,
    StructuredOutputT,
    build_json_schema_system_prompt,
    parse_structured_json,
)


class OllamaProvider:
    def __init__(
        self,
        *,
        base_url: str,
        model: str,
        timeout_seconds: float = 30.0,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        self._base_url = base_url.rstrip("/")
        self._model = model
        self._timeout_seconds = timeout_seconds
        self._transport = transport

    def generate_structured(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: type[StructuredOutputT],
    ) -> StructuredOutputT:
        # Ollama's `format` constrains output tokens but does not show the schema
        # inside the prompt context, so we also embed the JSON Schema in the system message.
        system_with_schema = build_json_schema_system_prompt(
            system_prompt, response_model
        )
        payload: dict[str, Any] = {
            "model": self._model,
            "stream": False,
            "format": response_model.model_json_schema(),
            "options": {"temperature": 0},
            "messages": [
                {"role": "system", "content": system_with_schema},
                {"role": "user", "content": user_prompt},
            ],
        }
        endpoint = f"{self._base_url}/api/chat"
        try:
            with httpx.Client(
                timeout=self._timeout_seconds,
                transport=self._transport,
            ) as client:
                response = client.post(endpoint, json=payload)
            response.raise_for_status()
        except httpx.HTTPError as error:
            raise AIProviderUnavailableError(
                f"Ollama request failed: {error}"
            ) from error

        raw_content = response.json()["message"]["content"]
        return parse_structured_json(raw_content, response_model)
