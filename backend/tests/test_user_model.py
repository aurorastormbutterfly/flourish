from pathlib import Path
from uuid import UUID

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import inspect
from sqlalchemy.exc import IntegrityError

from app.config import load_settings
from app.db.base import Base
from app.db.session import create_db_engine, create_session_factory
from app.models.user import User

BACKEND_ROOT = Path(__file__).resolve().parents[1]


class TestDatabaseSettings:
    def test_settings_provides_default_postgres_database_url(self) -> None:
        settings = load_settings(env_file=None)

        assert settings.database_url.startswith("postgresql+psycopg://")


class TestUserModel:
    def test_user_model_persists_with_uuid_and_timestamps(
        self,
        tmp_path: Path,
    ) -> None:
        database_url = f"sqlite:///{tmp_path / 'users.db'}"
        engine = create_db_engine(database_url)
        Base.metadata.create_all(bind=engine)
        session_factory = create_session_factory(engine)

        with session_factory() as session:
            user = User(
                email="test-user@example.com",
                hashed_password="hashed-password-123",
                full_name="Test User",
            )
            session.add(user)
            session.commit()
            session.refresh(user)

            assert isinstance(user.id, UUID)
            assert user.email == "test-user@example.com"
            assert user.full_name == "Test User"
            assert user.created_at is not None
            assert user.updated_at is not None

        engine.dispose()

    def test_user_model_allows_null_password_for_oauth_accounts(
        self,
        tmp_path: Path,
    ) -> None:
        database_url = f"sqlite:///{tmp_path / 'oauth_users.db'}"
        engine = create_db_engine(database_url)
        Base.metadata.create_all(bind=engine)
        session_factory = create_session_factory(engine)

        with session_factory() as session:
            oauth_user = User(
                email="oauth-user@example.com",
                hashed_password=None,
                full_name="OAuth Test User",
            )
            session.add(oauth_user)
            session.commit()
            session.refresh(oauth_user)

            assert oauth_user.hashed_password is None

        engine.dispose()

    def test_user_model_rejects_duplicate_emails(self, tmp_path: Path) -> None:
        database_url = f"sqlite:///{tmp_path / 'unique_email.db'}"
        engine = create_db_engine(database_url)
        Base.metadata.create_all(bind=engine)
        session_factory = create_session_factory(engine)

        with session_factory() as session:
            session.add(
                User(email="duplicate-user@example.com", hashed_password="hash-one")
            )
            session.commit()

            session.add(
                User(email="duplicate-user@example.com", hashed_password="hash-two")
            )
            with pytest.raises(IntegrityError):
                session.commit()
            session.rollback()

        engine.dispose()


class TestUserMigration:
    def test_alembic_migration_creates_and_drops_users_table(
        self,
        tmp_path: Path,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        database_url = f"sqlite:///{tmp_path / 'alembic_check.db'}"
        monkeypatch.setenv("DATABASE_URL", database_url)

        alembic_config = Config(str(BACKEND_ROOT / "alembic.ini"))
        alembic_config.set_main_option(
            "script_location", str(BACKEND_ROOT / "migrations")
        )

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
