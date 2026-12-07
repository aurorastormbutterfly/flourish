from app.ai.base import LLMProviderProtocol
from app.ai.bedrock_provider import BedrockProvider
from app.ai.ollama_provider import OllamaProvider
from app.config import Settings


def create_llm_provider(settings: Settings) -> LLMProviderProtocol:
    if settings.llm_provider == "ollama":
        return OllamaProvider(
            base_url=settings.ollama_base_url,
            model=settings.ollama_model,
            timeout_seconds=settings.llm_timeout_seconds,
        )

    if settings.llm_provider == "bedrock":
        return BedrockProvider(
            region_name=settings.bedrock_region,
            model_id=settings.bedrock_model_id,
            timeout_seconds=settings.llm_timeout_seconds,
        )

    raise ValueError(f"Unsupported LLM provider: {settings.llm_provider}")
