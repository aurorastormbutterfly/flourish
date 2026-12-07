from typing import Any

from app.ai.base import StructuredOutputT
from pydantic import BaseModel


class FakeLLMProvider:
    # Shared test double for Ollama / Bedrock so unit and API tests never make
    # real AI calls. Accepts either a canned output model or an error to raise.
    def __init__(
        self,
        output: BaseModel | None = None,
        error: Exception | None = None,
    ) -> None:
        self._output = output
        self._error = error
        self.last_system_prompt: str | None = None
        self.last_user_prompt: str | None = None
        self.last_response_model: type[Any] | None = None

    def generate_structured(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: type[StructuredOutputT],
    ) -> StructuredOutputT:
        self.last_system_prompt = system_prompt
        self.last_user_prompt = user_prompt
        self.last_response_model = response_model
        if self._error is not None:
            raise self._error
        assert isinstance(self._output, response_model)
        return self._output
