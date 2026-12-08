import pytest
from sqlalchemy.pool import NullPool

from app.config import Settings
from app.db.session import create_db_engine

from tests.conftest import TEST_JWT_SECRET


class TestDatabasePooling:
    def test_create_db_engine_uses_standard_pool_by_default(self) -> None:
        engine = create_db_engine(
            "postgresql+psycopg://flourish:flourish_dev@localhost:5432/flourish"
        )
        try:
            assert not isinstance(engine.pool, NullPool)
        finally:
            engine.dispose()

    def test_create_db_engine_uses_null_pool_when_enabled(self) -> None:
        engine = create_db_engine(
            "postgresql+psycopg://flourish:flourish_dev@localhost:5432/flourish",
            use_null_pool=True,
        )
        try:
            assert isinstance(engine.pool, NullPool)
        finally:
            engine.dispose()

    def test_settings_enables_null_pool_automatically_inside_aws_lambda(
        self,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        monkeypatch.delenv("AWS_LAMBDA_FUNCTION_NAME", raising=False)
        local_settings = Settings(jwt_secret_key=TEST_JWT_SECRET)
        assert local_settings.should_use_null_pool is False

        monkeypatch.setenv("AWS_LAMBDA_FUNCTION_NAME", "flourish-api-staging")
        lambda_settings = Settings(jwt_secret_key=TEST_JWT_SECRET)
        assert lambda_settings.should_use_null_pool is True
