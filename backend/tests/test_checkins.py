from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import inspect

from app.db.session import create_db_engine
from app.services.checkin_service import calculate_suggested_cycle_day
from tests.conftest import _register_and_get_headers

BACKEND_ROOT = Path(__file__).resolve().parents[1]

class TestCheckInAccessAndOwnership:
    def test_checkins_list_rejects_unauthenticated_request(
        self,
        client: TestClient,
    ) -> None:
        assert client.get("/api/v1/checkins").status_code == 401

    def test_checkins_create_rejects_unauthenticated_request(
        self,
        client: TestClient,
    ) -> None:
        assert (
            client.post(
                "/api/v1/checkins", json={"episode_status": "crystal_clear"}
            ).status_code
            == 401
        )

    def test_checkins_delete_rejects_unauthenticated_request(
        self,
        client: TestClient,
    ) -> None:
        assert client.delete(f"/api/v1/checkins/{uuid4()}").status_code == 401

    def test_user_list_only_contains_own_checkins(
        self,
        client: TestClient,
    ) -> None:
        user_a_headers = _register_and_get_headers(client, "user-a@example.com")
        user_b_headers = _register_and_get_headers(client, "user-b@example.com")

        user_a_checkin = client.post(
            "/api/v1/checkins",
            headers=user_a_headers,
            json={"episode_status": "crystal_clear", "sleep_hours": 8.0},
        ).json()
        user_b_checkin = client.post(
            "/api/v1/checkins",
            headers=user_b_headers,
            json={"episode_status": "migraine", "pain_severity": 6},
        ).json()

        user_a_items = client.get("/api/v1/checkins", headers=user_a_headers).json()[
            "items"
        ]
        assert [item["id"] for item in user_a_items] == [user_a_checkin["id"]]

        user_b_items = client.get("/api/v1/checkins", headers=user_b_headers).json()[
            "items"
        ]
        assert [item["id"] for item in user_b_items] == [user_b_checkin["id"]]

    def test_user_cannot_delete_another_users_checkin(
        self,
        client: TestClient,
    ) -> None:
        user_a_headers = _register_and_get_headers(client, "user-a@example.com")
        user_b_headers = _register_and_get_headers(client, "user-b@example.com")

        user_b_checkin = client.post(
            "/api/v1/checkins",
            headers=user_b_headers,
            json={"episode_status": "migraine", "pain_severity": 6},
        ).json()

        cross_user_delete = client.delete(
            f"/api/v1/checkins/{user_b_checkin['id']}",
            headers=user_a_headers,
        )
        assert cross_user_delete.status_code == 404

    def test_owner_can_delete_own_checkin(self, client: TestClient) -> None:
        headers = _register_and_get_headers(client, "test-user@example.com")
        created_id = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={"episode_status": "crystal_clear"},
        ).json()["id"]

        delete_response = client.delete(
            f"/api/v1/checkins/{created_id}", headers=headers
        )
        assert delete_response.status_code == 204

        remaining_items = client.get("/api/v1/checkins", headers=headers).json()[
            "items"
        ]
        assert remaining_items == []


class TestCheckInCreationAndValidation:
    def test_create_crystal_clear_checkin_returns_201(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client, "test-user@example.com")

        response = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "episode_status": "crystal_clear",
                "sleep_hours": 7.5,
                "cycle_day": 14,
                "custom_fields": {
                    "water_litres": 2.0,
                    "exercise_mins": 30,
                    "meals": "Oats, lentil soup, salmon with greens",
                },
            },
        )

        assert response.status_code == 201

    def test_create_crystal_clear_checkin_persists_daily_fields(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client, "test-user@example.com")

        created = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "episode_status": "crystal_clear",
                "sleep_hours": 7.5,
                "cycle_day": 14,
                "custom_fields": {
                    "water_litres": 2.0,
                    "exercise_mins": 30,
                    "meals": "Oats, lentil soup, salmon with greens",
                },
            },
        ).json()

        assert created["episode_status"] == "crystal_clear"
        assert created["pain_severity"] is None
        assert created["sleep_hours"] == 7.5
        assert created["cycle_day"] == 14
        assert created["episode_details"] == {}
        assert created["custom_fields"]["water_litres"] == 2.0
        assert created["source"] == "manual"

    def test_created_checkin_is_listed_for_user(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client, "test-user@example.com")

        created = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "episode_status": "crystal_clear",
                "sleep_hours": 7.5,
                "cycle_day": 14,
            },
        ).json()

        list_response = client.get("/api/v1/checkins", headers=headers)
        assert list_response.status_code == 200
        body = list_response.json()
        assert len(body["items"]) == 1
        assert body["items"][0]["id"] == created["id"]

    def test_created_checkin_updates_suggested_cycle_day(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client, "test-user@example.com")

        client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "episode_status": "crystal_clear",
                "cycle_day": 14,
            },
        )

        body = client.get("/api/v1/checkins", headers=headers).json()
        assert body["suggested_cycle_day"] == 14

    def test_create_migraine_checkin_preserves_migraine_status_and_pain_severity(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client, "test-user@example.com")

        response = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "episode_status": "migraine",
                "pain_severity": 8,
                "sleep_hours": 5.25,
                "cycle_day": 26,
                "episode_details": {
                    "with_aura": True,
                    "nausea": True,
                    "vomiting": False,
                    "medication_taken": True,
                    "medications": [
                        {
                            "category": "painkiller",
                            "name": "ibuprofen",
                            "dose": "400mg",
                            "responsive": False,
                        },
                        {
                            "category": "triptan",
                            "name": "sumatriptan",
                            "dose": "50mg",
                            "responsive": True,
                        },
                    ],
                    "duration_pre_meds_hours": 1.5,
                    "duration_post_meds_hours": 2.0,
                    "other_symptoms": {
                        "light_sensitivity": "high",
                        "neck_stiffness": "left side",
                    },
                },
            },
        )

        assert response.status_code == 201
        body = response.json()
        assert body["episode_status"] == "migraine"
        assert body["pain_severity"] == 8

    def test_create_migraine_checkin_preserves_medication_details(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client, "test-user@example.com")

        body = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "episode_status": "migraine",
                "pain_severity": 8,
                "episode_details": {
                    "medication_taken": True,
                    "medications": [
                        {
                            "category": "painkiller",
                            "name": "ibuprofen",
                            "dose": "400mg",
                            "responsive": False,
                        },
                        {
                            "category": "triptan",
                            "name": "sumatriptan",
                            "dose": "50mg",
                            "responsive": True,
                        },
                    ],
                },
            },
        ).json()

        details = body["episode_details"]
        assert len(details["medications"]) == 2
        assert details["medications"][1]["category"] == "triptan"
        assert details["medications"][1]["responsive"] is True

    def test_create_migraine_checkin_preserves_duration_and_symptom_fields(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client, "test-user@example.com")

        body = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "episode_status": "migraine",
                "pain_severity": 8,
                "episode_details": {
                    "with_aura": True,
                    "nausea": True,
                    "vomiting": False,
                    "duration_pre_meds_hours": 1.5,
                    "duration_post_meds_hours": 2.0,
                    "other_symptoms": {
                        "light_sensitivity": "high",
                        "neck_stiffness": "left side",
                    },
                },
            },
        ).json()

        details = body["episode_details"]
        assert details["with_aura"] is True
        assert details["nausea"] is True
        assert details["vomiting"] is False
        assert details["duration_pre_meds_hours"] == 1.5
        assert details["duration_post_meds_hours"] == 2.0
        assert details["other_symptoms"]["light_sensitivity"] == "high"

    def test_create_headache_checkin_allows_painkiller_medication(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client, "test-user@example.com")

        response = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "episode_status": "headache",
                "episode_details": {
                    "intensity": "medium",
                    "medication_taken": True,
                    "medications": [
                        {
                            "category": "painkiller",
                            "name": "paracetamol",
                            "dose": "1000mg",
                            "responsive": True,
                        }
                    ],
                    "duration_pre_meds_hours": 1.0,
                    "duration_post_meds_hours": 0.5,
                },
            },
        )
        assert response.status_code == 201
        assert response.json()["episode_details"]["intensity"] == "medium"

    def test_create_headache_checkin_rejects_triptan_medication(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client, "test-user@example.com")

        response = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "episode_status": "headache",
                "episode_details": {
                    "intensity": "severe",
                    "medication_taken": True,
                    "medications": [
                        {
                            "category": "triptan",
                            "name": "sumatriptan",
                            "dose": "50mg",
                        }
                    ],
                },
            },
        )
        assert response.status_code == 422

    def test_checkin_rejects_cycle_day_above_supported_range(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client, "test-user@example.com")

        assert (
            client.post(
                "/api/v1/checkins",
                headers=headers,
                json={"episode_status": "crystal_clear", "cycle_day": 41},
            ).status_code
            == 422
        )

    def test_checkin_rejects_sleep_hours_above_24(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client, "test-user@example.com")

        assert (
            client.post(
                "/api/v1/checkins",
                headers=headers,
                json={"episode_status": "crystal_clear", "sleep_hours": 25},
            ).status_code
            == 422
        )

    def test_checkin_rejects_migraine_pain_severity_above_10(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client, "test-user@example.com")

        assert (
            client.post(
                "/api/v1/checkins",
                headers=headers,
                json={"episode_status": "migraine", "pain_severity": 11},
            ).status_code
            == 422
        )

    def test_checkin_rejects_pain_severity_for_crystal_clear_status(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client, "test-user@example.com")

        assert (
            client.post(
                "/api/v1/checkins",
                headers=headers,
                json={"episode_status": "crystal_clear", "pain_severity": 3},
            ).status_code
            == 422
        )


class TestCycleDaySuggestion:
    def test_calculate_suggested_cycle_day_increments_with_elapsed_days(
        self,
    ) -> None:
        now = datetime(2026, 12, 6, 12, 0, tzinfo=UTC)
        assert calculate_suggested_cycle_day(10, now - timedelta(days=3), now) == 13

    def test_calculate_suggested_cycle_day_returns_none_after_day_40(
        self,
    ) -> None:
        now = datetime(2026, 12, 6, 12, 0, tzinfo=UTC)
        assert calculate_suggested_cycle_day(38, now - timedelta(days=5), now) is None

    def test_list_response_suggests_next_cycle_day_from_recent_entry(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client, "test-user@example.com")
        two_days_ago = (datetime.now(UTC) - timedelta(days=2)).isoformat()

        client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": two_days_ago,
                "episode_status": "crystal_clear",
                "cycle_day": 12,
            },
        )

        body = client.get("/api/v1/checkins", headers=headers).json()
        assert body["suggested_cycle_day"] == 14

    def test_list_response_resets_suggested_cycle_day_after_day_one_entry(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client, "test-user@example.com")
        two_days_ago = (datetime.now(UTC) - timedelta(days=2)).isoformat()

        client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": two_days_ago,
                "episode_status": "crystal_clear",
                "cycle_day": 12,
            },
        )

        client.post(
            "/api/v1/checkins",
            headers=headers,
            json={"episode_status": "crystal_clear", "cycle_day": 1},
        )
        reset_body = client.get("/api/v1/checkins", headers=headers).json()
        assert reset_body["suggested_cycle_day"] == 1


class TestCheckInsMigration:
    def test_alembic_migration_creates_and_drops_check_ins_table(
        self,
        tmp_path: Path,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        database_url = f"sqlite:///{tmp_path / 'alembic_checkins.db'}"
        monkeypatch.setenv("DATABASE_URL", database_url)

        alembic_config = Config(str(BACKEND_ROOT / "alembic.ini"))
        alembic_config.set_main_option(
            "script_location", str(BACKEND_ROOT / "migrations")
        )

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
