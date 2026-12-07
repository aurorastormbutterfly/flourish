import os
from pathlib import Path
from typing import Literal
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


REPO_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    app_name: str = "Flourish API"
    cors_origins: str = "http://localhost:3000"
    frontend_url: str = "http://localhost:3000"
    database_url: str = (
        "postgresql+psycopg://flourish:flourish_dev@localhost:5432/flourish"
    )
    db_use_null_pool: bool = False
    jwt_secret_key: str = Field(min_length=32, repr=False)
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7
    cookie_secure: bool = False
    origin_verify_secret: str | None = Field(default=None, repr=False)

    google_client_id: str | None = None
    google_client_secret: str | None = Field(default=None, repr=False)
    google_redirect_uri: str = "http://localhost:8000/api/v1/auth/google/callback"
    llm_provider: Literal["ollama", "bedrock"] = "ollama"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "mistral"
    bedrock_region: str = "eu-west-2"
    bedrock_model_id: str = "mistral.mistral-large-2407-v1:0"
    llm_timeout_seconds: float = Field(default=30.0, gt=0)


    model_config = SettingsConfigDict(
        env_file=REPO_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [
            origin.strip()
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]

    @property
    def google_oauth_enabled(self) -> bool:
        return bool(self.google_client_id and self.google_client_secret)

    @property
    def should_use_null_pool(self) -> bool:
        return self.db_use_null_pool or bool(
            os.environ.get("AWS_LAMBDA_FUNCTION_NAME")
        )


def load_settings(*, env_file: Path | None = REPO_ROOT / ".env") -> Settings:
    # Pydantic BaseSettings populates required fields from environment variables
    # and accepts _env_file at runtime, which static dataclass checkers do not model.
    return Settings(_env_file=env_file)  # pyright: ignore[reportCallIssue]
