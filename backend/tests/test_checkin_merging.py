from datetime import UTC, datetime

from fastapi.testclient import TestClient

from tests.conftest import _register_and_get_headers


class TestOptionalEpisodeStatus:
    def test_checkin_rejects_empty_submission_with_no_data_points(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client)

        response = client.post("/api/v1/checkins", headers=headers, json={})

        assert response.status_code == 422

    def test_checkin_allows_logging_a_single_daily_metric_without_episode_status(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client)

        response = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={"sleep_hours": 7.5},
        )

        assert response.status_code == 201
        body = response.json()
        assert body["episode_status"] is None
        assert body["sleep_hours"] == 7.5


class TestSameDayMerging:
    def test_same_day_non_conflicting_submission_returns_existing_checkin_id(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client)
        morning = datetime(2026, 12, 6, 8, 0, tzinfo=UTC).isoformat()
        evening = datetime(2026, 12, 6, 18, 30, tzinfo=UTC).isoformat()

        morning_response = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": morning,
                "sleep_hours": 6.5,
                "custom_fields": {"bedtime": "23:15", "sleep_quality": "poor"},
            },
        )
        assert morning_response.status_code == 201
        checkin_id = morning_response.json()["id"]

        evening_response = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": evening,
                "episode_status": "migraine",
                "pain_severity": 7,
                "episode_details": {"with_aura": True, "nausea": True},
                "custom_fields": {"water_litres": 1.5, "stress_level": "high"},
            },
        )

        assert evening_response.status_code == 200
        assert evening_response.json()["id"] == checkin_id

    def test_same_day_non_conflicting_submission_merges_fields_across_updates(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client)
        morning = datetime(2026, 12, 6, 8, 0, tzinfo=UTC).isoformat()
        evening = datetime(2026, 12, 6, 18, 30, tzinfo=UTC).isoformat()

        client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": morning,
                "sleep_hours": 6.5,
                "custom_fields": {"bedtime": "23:15", "sleep_quality": "poor"},
            },
        )

        merged = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": evening,
                "episode_status": "migraine",
                "pain_severity": 7,
                "episode_details": {"with_aura": True, "nausea": True},
                "custom_fields": {"water_litres": 1.5, "stress_level": "high"},
            },
        ).json()

        assert merged["sleep_hours"] == 6.5
        assert merged["episode_status"] == "migraine"
        assert merged["pain_severity"] == 7
        assert merged["episode_details"]["with_aura"] is True
        assert merged["custom_fields"]["bedtime"] == "23:15"
        assert merged["custom_fields"]["water_litres"] == 1.5
        assert merged["custom_fields"]["stress_level"] == "high"

    def test_same_day_non_conflicting_submission_keeps_single_record_for_day(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client)
        morning = datetime(2026, 12, 6, 8, 0, tzinfo=UTC).isoformat()
        evening = datetime(2026, 12, 6, 18, 30, tzinfo=UTC).isoformat()

        client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": morning,
                "sleep_hours": 6.5,
                "custom_fields": {"bedtime": "23:15", "sleep_quality": "poor"},
            },
        )

        client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": evening,
                "episode_status": "migraine",
                "pain_severity": 7,
                "episode_details": {"with_aura": True, "nausea": True},
                "custom_fields": {"water_litres": 1.5, "stress_level": "high"},
            },
        )

        items = client.get("/api/v1/checkins", headers=headers).json()["items"]
        assert len(items) == 1

    def test_same_day_meals_append_combines_meals_and_updates_count(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client)
        day_timestamp = datetime(2026, 12, 6, 9, 0, tzinfo=UTC).isoformat()

        first = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": day_timestamp,
                "custom_fields": {
                    "meals": [
                        {"type": "breakfast", "time": "08:00", "food": "Porridge"}
                    ],
                    "meals_count": 1,
                },
            },
        )
        assert first.status_code == 201

        appended = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": day_timestamp,
                "meals_mode": "append",
                "custom_fields": {
                    "meals": [{"type": "lunch", "time": "13:00", "food": "Soup"}],
                    "meals_count": 1,
                },
            },
        )
        assert appended.status_code == 200
        appended_fields = appended.json()["custom_fields"]
        assert len(appended_fields["meals"]) == 2
        assert appended_fields["meals_count"] == 2

    def test_same_day_meals_replace_overwrites_previous_meals_and_count(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client)
        day_timestamp = datetime(2026, 12, 6, 9, 0, tzinfo=UTC).isoformat()

        client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": day_timestamp,
                "custom_fields": {
                    "meals": [
                        {"type": "breakfast", "time": "08:00", "food": "Porridge"}
                    ],
                    "meals_count": 1,
                },
            },
        )

        client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": day_timestamp,
                "meals_mode": "append",
                "custom_fields": {
                    "meals": [{"type": "lunch", "time": "13:00", "food": "Soup"}],
                    "meals_count": 1,
                },
            },
        )

        replaced = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": day_timestamp,
                "meals_mode": "replace",
                "custom_fields": {
                    "meals": [{"type": "brunch", "time": "11:00", "food": "Eggs"}],
                    "meals_count": 1,
                },
            },
        )
        assert replaced.status_code == 200
        replaced_fields = replaced.json()["custom_fields"]
        assert replaced_fields["meals"] == [
            {"type": "brunch", "time": "11:00", "food": "Eggs"}
        ]
        assert replaced_fields["meals_count"] == 1

    def test_same_day_conflicting_fields_return_409_with_conflict_details(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client)
        day_timestamp = datetime(2026, 12, 6, 10, 0, tzinfo=UTC).isoformat()

        client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": day_timestamp,
                "sleep_hours": 7.0,
                "custom_fields": {"bedtime": "22:30", "water_litres": 2.0},
            },
        )

        conflict_response = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": day_timestamp,
                "sleep_hours": 6.5,
                "custom_fields": {"bedtime": "23:30", "stress_level": "high"},
            },
        )
        assert conflict_response.status_code == 409
        conflict_body = conflict_response.json()
        conflicts_by_field = {
            item["field"]: item for item in conflict_body["conflicts"]
        }
        assert set(conflicts_by_field.keys()) == {"sleep_hours", "bedtime"}
        assert conflicts_by_field["sleep_hours"]["existing_value"] == 7.0
        assert conflicts_by_field["sleep_hours"]["incoming_value"] == 6.5
        assert conflicts_by_field["bedtime"]["existing_value"] == "22:30"
        assert conflicts_by_field["bedtime"]["incoming_value"] == "23:30"

    def test_conflict_submission_does_not_mutate_existing_values_before_confirmation(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client)
        day_timestamp = datetime(2026, 12, 6, 10, 0, tzinfo=UTC).isoformat()

        client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": day_timestamp,
                "sleep_hours": 7.0,
                "custom_fields": {"bedtime": "22:30", "water_litres": 2.0},
            },
        )

        client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": day_timestamp,
                "sleep_hours": 6.5,
                "custom_fields": {"bedtime": "23:30", "stress_level": "high"},
            },
        )

        stored = client.get("/api/v1/checkins", headers=headers).json()["items"][0]
        assert stored["sleep_hours"] == 7.0
        assert stored["custom_fields"]["bedtime"] == "22:30"
        assert "stress_level" not in stored["custom_fields"]

    def test_replace_confirmation_updates_conflicting_values_and_preserves_unrelated_fields(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client)
        day_timestamp = datetime(2026, 12, 6, 10, 0, tzinfo=UTC).isoformat()

        client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": day_timestamp,
                "sleep_hours": 7.0,
                "custom_fields": {"bedtime": "22:30", "water_litres": 2.0},
            },
        )

        client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": day_timestamp,
                "sleep_hours": 6.5,
                "custom_fields": {"bedtime": "23:30", "stress_level": "high"},
            },
        )

        confirmed_response = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": day_timestamp,
                "sleep_hours": 6.5,
                "on_conflict": "replace",
                "custom_fields": {"bedtime": "23:30", "stress_level": "high"},
            },
        )
        assert confirmed_response.status_code == 200
        updated = confirmed_response.json()
        assert updated["sleep_hours"] == 6.5
        assert updated["custom_fields"]["bedtime"] == "23:30"
        assert updated["custom_fields"]["water_litres"] == 2.0
        assert updated["custom_fields"]["stress_level"] == "high"

    def test_same_day_untracked_factors_append_silently_without_conflict(
        self,
        client: TestClient,
    ) -> None:
        headers = _register_and_get_headers(client)
        day_timestamp = datetime(2026, 12, 6, 9, 0, tzinfo=UTC).isoformat()

        first_factor = {
            "name": "caffeine_cups",
            "value": "3",
            "reason": "Mentioned 3 coffees",
        }
        second_factor = {
            "name": "weather",
            "value": "thunderstorm",
            "reason": "Barometric pressure drop before pain started",
        }

        first = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": day_timestamp,
                "source": "free_text",
                "raw_text": "Had 3 coffees before noon.",
                "custom_fields": {"untracked_factors": [first_factor]},
            },
        )
        assert first.status_code == 201

        second = client.post(
            "/api/v1/checkins",
            headers=headers,
            json={
                "recorded_at": day_timestamp,
                "source": "free_text",
                "raw_text": "Big thunderstorm rolled in tonight.",
                "custom_fields": {"untracked_factors": [second_factor]},
            },
        )
        assert second.status_code == 200
        assert second.json()["custom_fields"]["untracked_factors"] == [
            first_factor,
            second_factor,
        ]
