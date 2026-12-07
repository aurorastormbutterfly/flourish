import json
from typing import Protocol, TypeVar

from pydantic import BaseModel, ValidationError

StructuredOutputT = TypeVar("StructuredOutputT", bound=BaseModel)


class AIProviderError(Exception):
    """Base exception for all AI provider failures."""


class AIProviderUnavailableError(AIProviderError):
    """Raised when the upstream AI service cannot be reached or rejects a request."""


class AIResponseFormatError(AIProviderError):
    """Raised when the AI returns empty, invalid, or schema-mismatched JSON."""


class LLMProviderProtocol(Protocol):
    def generate_structured(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: type[StructuredOutputT],
    ) -> StructuredOutputT: ...


def strip_markdown_code_fence(raw_text: str) -> str:
    cleaned = raw_text.strip()
    if not cleaned.startswith("```"):
        return cleaned

    lines = cleaned.splitlines()
    if len(lines) >= 2 and lines[-1].strip() == "```":
        return "\n".join(lines[1:-1]).strip()
    return cleaned


def parse_structured_json(
    raw_text: str,
    response_model: type[StructuredOutputT],
) -> StructuredOutputT:
    cleaned = strip_markdown_code_fence(raw_text)
    if not cleaned:
        raise AIResponseFormatError("AI provider returned an empty response.")

    try:
        return response_model.model_validate_json(cleaned)
    except ValidationError as error:
        raise AIResponseFormatError(
            f"AI response did not match {response_model.__name__}: {error}"
        ) from error


def build_json_schema_system_prompt(
    system_prompt: str,
    response_model: type[BaseModel],
) -> str:
    schema_json = json.dumps(response_model.model_json_schema(), indent=2)
    return (
        f"{system_prompt.strip()}\n\n"
        "Respond with a single valid JSON object matching this JSON schema. "
        "Do not include markdown code fences or extra commentary.\n"
        f"{schema_json}"
    )
