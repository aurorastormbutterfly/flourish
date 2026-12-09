from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from alembic.script import ScriptDirectory
from sqlalchemy import inspect

from app.db.session import create_db_engine

BACKEND_ROOT = Path(__file__).resolve().parents[1]


def _build_alembic_config() -> Config:
    alembic_config = Config(str(BACKEND_ROOT / "alembic.ini"))
    alembic_config.set_main_option("script_location", str(BACKEND_ROOT / "migrations"))
    return alembic_config


class TestMigrationPolicies:
    def test_alembic_revision_ids_fit_project_length_limit(
        self,
        tmp_path: Path,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        database_url = f"sqlite:///{tmp_path / 'alembic_policies.db'}"
        monkeypatch.setenv("DATABASE_URL", database_url)

        script_dir = ScriptDirectory.from_config(_build_alembic_config())
        for migration_script in script_dir.walk_revisions():
            assert len(migration_script.revision) <= 32


class TestSchemaMigrations:
    def test_alembic_migration_creates_and_drops_users_table(
        self,
        tmp_path: Path,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        database_url = f"sqlite:///{tmp_path / 'alembic_users.db'}"
        monkeypatch.setenv("DATABASE_URL", database_url)

        alembic_config = _build_alembic_config()
        command.upgrade(alembic_config, "head")

        engine = create_db_engine(database_url)
        inspector = inspect(engine)
        assert "users" in inspector.get_table_names()
        column_names = {column["name"] for column in inspector.get_columns("users")}
        assert column_names == {
            "id",
            "email",
            "hashed_password",
            "full_name",
            "created_at",
            "updated_at",
        }
        engine.dispose()

        command.downgrade(alembic_config, "base")

        engine = create_db_engine(database_url)
        assert "users" not in inspect(engine).get_table_names()
        engine.dispose()

    def test_alembic_migration_creates_and_drops_oauth_accounts_table(
        self,
        tmp_path: Path,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        database_url = f"sqlite:///{tmp_path / 'alembic_oauth.db'}"
        monkeypatch.setenv("DATABASE_URL", database_url)

        alembic_config = _build_alembic_config()
        command.upgrade(alembic_config, "head")

        engine = create_db_engine(database_url)
        inspector = inspect(engine)
        assert "oauth_accounts" in inspector.get_table_names()
        column_names = {
            column["name"] for column in inspector.get_columns("oauth_accounts")
        }
        assert column_names == {
            "id",
            "user_id",
            "provider",
            "provider_user_id",
            "created_at",
        }
        engine.dispose()

        command.downgrade(alembic_config, "0001_create_users_table")

        engine = create_db_engine(database_url)
        tables_after_downgrade = inspect(engine).get_table_names()
        assert "users" in tables_after_downgrade
        assert "oauth_accounts" not in tables_after_downgrade
        engine.dispose()

    def test_alembic_migration_creates_and_drops_check_ins_table(
        self,
        tmp_path: Path,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        database_url = f"sqlite:///{tmp_path / 'alembic_checkins.db'}"
        monkeypatch.setenv("DATABASE_URL", database_url)

        alembic_config = _build_alembic_config()
        command.upgrade(alembic_config, "head")

        engine = create_db_engine(database_url)
        inspector = inspect(engine)
        assert "check_ins" in inspector.get_table_names()
        column_names = {
            column["name"] for column in inspector.get_columns("check_ins")
        }
        assert column_names == {
            "id",
            "user_id",
            "recorded_at",
            "episode_status",
            "pain_severity",
            "sleep_hours",
            "cycle_day",
            "episode_details",
            "custom_fields",
            "raw_text",
            "source",
            "created_at",
        }
        engine.dispose()

        command.downgrade(alembic_config, "0002_create_oauth_accounts_table")

        engine = create_db_engine(database_url)
        tables_after_downgrade = inspect(engine).get_table_names()
        assert "oauth_accounts" in tables_after_downgrade
        assert "check_ins" not in tables_after_downgrade
        engine.dispose()

    def test_alembic_migration_allows_nullable_episode_status(
        self,
        tmp_path: Path,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        database_url = f"sqlite:///{tmp_path / 'alembic_nullable_status.db'}"
        monkeypatch.setenv("DATABASE_URL", database_url)

        command.upgrade(_build_alembic_config(), "head")

        engine = create_db_engine(database_url)
        columns = {
            col["name"]: col for col in inspect(engine).get_columns("check_ins")
        }
        assert columns["episode_status"]["nullable"] is True
        engine.dispose()
