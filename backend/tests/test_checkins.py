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

BACKEND_ROOT = Path(__file__).resolve().parents[1]


def _register_and_get_headers(
    client: TestClient,
    email: str,
) -> dict[str, str]:
    response = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "test-password-123"},
    )
    assert response.status_code == 201
    access_token = response.json()["access_token"]
    return {"Authorization": f"Bearer {access_token}"}


class TestCheckInAccessAndOwnership:
    def test_checkin_endpoints_reject_unauthenticated_requests(
        self,
        client: TestClient,
    ) -> None:
        assert client.get("/api/v1/checkins").status_code == 401
        assert (
            client.post(
                "/api/v1/checkins", json={"episode_status": "crystal_clear"}
            ).status_code
            == 401
        )
        assert client.delete(f"/api/v1/checkins/{uuid4()}").status_code == 401

    def test_checkins_enforce_strict_per_user_ownership_isolation(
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

        cross_user_delete = client.delete(
            f"/api/v1/checkins/{user_b_checkin['id']}",
            headers=user_a_headers,
        )
        assert cross_user_delete.status_code == 404

        user_b_items = client.get("/api/v1/checkins", headers=user_b_headers).json()[
            "items"
        ]
        assert [item["id"] for item in user_b_items] == [user_b_checkin["id"]]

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
    def test_create_and_list_crystal_clear_checkin_with_daily_fields(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client, "test-user@example.com")

        create_response = client.post(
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

        assert create_response.status_code == 201
        created = create_response.json()
        assert created["episode_status"] == "crystal_clear"
        assert created["pain_severity"] is None
        assert created["sleep_hours"] == 7.5
        assert created["cycle_day"] == 14
        assert created["episode_details"] == {}
        assert created["custom_fields"]["water_litres"] == 2.0
        assert created["source"] == "manual"

        list_response = client.get("/api/v1/checkins", headers=headers)
        assert list_response.status_code == 200
        body = list_response.json()
        assert len(body["items"]) == 1
        assert body["items"][0]["id"] == created["id"]
        assert body["suggested_cycle_day"] == 14

    def test_create_migraine_checkin_with_full_clinical_details(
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
        details = body["episode_details"]
        assert details["with_aura"] is True
        assert details["nausea"] is True
        assert details["vomiting"] is False
        assert len(details["medications"]) == 2
        assert details["medications"][1]["category"] == "triptan"
        assert details["medications"][1]["responsive"] is True
        assert details["duration_pre_meds_hours"] == 1.5
        assert details["duration_post_meds_hours"] == 2.0
        assert details["other_symptoms"]["light_sensitivity"] == "high"

    def test_create_headache_checkin_allows_painkillers_and_rejects_triptans(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client, "test-user@example.com")

        valid_headache = client.post(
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
        assert valid_headache.status_code == 201
        assert valid_headache.json()["episode_details"]["intensity"] == "medium"

        invalid_headache_with_triptan = client.post(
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
        assert invalid_headache_with_triptan.status_code == 422

    def test_checkin_validation_rejects_out_of_range_metrics(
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
        assert (
            client.post(
                "/api/v1/checkins",
                headers=headers,
                json={"episode_status": "crystal_clear", "sleep_hours": 25},
            ).status_code
            == 422
        )
        assert (
            client.post(
                "/api/v1/checkins",
                headers=headers,
                json={"episode_status": "migraine", "pain_severity": 11},
            ).status_code
            == 422
        )
        assert (
            client.post(
                "/api/v1/checkins",
                headers=headers,
                json={"episode_status": "crystal_clear", "pain_severity": 3},
            ).status_code
            == 422
        )


class TestCycleDaySuggestion:
    def test_suggested_cycle_day_auto_increments_and_resets_cleanly(
        self,
        client: TestClient,
    ) -> None:
        now = datetime(2026, 12, 6, 12, 0, tzinfo=UTC)
        assert calculate_suggested_cycle_day(10, now - timedelta(days=3), now) == 13
        assert calculate_suggested_cycle_day(38, now - timedelta(days=5), now) is None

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

        # Starting period resets cycle day to 1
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
