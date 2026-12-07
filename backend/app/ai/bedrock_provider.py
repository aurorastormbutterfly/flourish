from typing import Any

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

from app.ai.base import (
    AIProviderUnavailableError,
    StructuredOutputT,
    build_json_schema_system_prompt,
    parse_structured_json,
)


class BedrockProvider:
    def __init__(
        self,
        *,
        region_name: str,
        model_id: str,
        timeout_seconds: float = 30.0,
        bedrock_client: Any | None = None,
    ) -> None:
        self._region_name = region_name
        self._model_id = model_id
        self._timeout_seconds = timeout_seconds
        self._bedrock_client = bedrock_client

    def _get_client(self) -> Any:
        if self._bedrock_client is None:
            self._bedrock_client = boto3.client(
                "bedrock-runtime",
                region_name=self._region_name,
                config=Config(
                    connect_timeout=self._timeout_seconds,
                    read_timeout=self._timeout_seconds,
                ),
            )
        return self._bedrock_client

    def generate_structured(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        response_model: type[StructuredOutputT],
    ) -> StructuredOutputT:
        system_with_schema = build_json_schema_system_prompt(
            system_prompt, response_model
        )
        try:
            response = self._get_client().converse(
                modelId=self._model_id,
                system=[{"text": system_with_schema}],
                messages=[
                    {
                        "role": "user",
                        "content": [{"text": user_prompt}],
                    }
                ],
                inferenceConfig={"temperature": 0.0},
            )
        except (ClientError, BotoCoreError) as error:
            raise AIProviderUnavailableError(
                f"Bedrock request failed: {error}"
            ) from error
        raw_content = response["output"]["message"]["content"][0]["text"]
        return parse_structured_json(raw_content, response_model)
