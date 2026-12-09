from app.models.checkin import CheckIn
from app.schemas.checkin import CheckInCreate
from app.services.checkin_merge import (
    detect_merge_conflicts,
    merge_custom_fields,
    merge_episode_details,
)


class TestDetectMergeConflicts:
    def test_returns_no_conflicts_when_incoming_fields_do_not_overlap(self) -> None:
        existing = CheckIn(
            sleep_hours=7.0,
            episode_details={},
            custom_fields={"bedtime": "22:30"},
        )
        incoming = CheckInCreate(custom_fields={"water_litres": 2.0})

        conflicts = detect_merge_conflicts(existing, incoming)

        assert conflicts == []

    def test_flags_conflict_when_top_level_sleep_hours_differs(self) -> None:
        existing = CheckIn(
            sleep_hours=7.0,
            episode_details={},
            custom_fields={},
        )
        incoming = CheckInCreate(sleep_hours=6.5)

        conflicts = detect_merge_conflicts(existing, incoming)

        assert len(conflicts) == 1
        assert conflicts[0].field == "sleep_hours"
        assert conflicts[0].existing_value == 7.0
        assert conflicts[0].incoming_value == 6.5

    def test_returns_no_conflict_when_top_level_sleep_hours_matches(self) -> None:
        existing = CheckIn(
            sleep_hours=7.5,
            episode_details={},
            custom_fields={},
        )
        incoming = CheckInCreate(sleep_hours=7.5)

        conflicts = detect_merge_conflicts(existing, incoming)

        assert conflicts == []

    def test_flags_conflict_when_custom_field_value_differs(self) -> None:
        existing = CheckIn(
            episode_details={},
            custom_fields={"bedtime": "22:30"},
        )
        incoming = CheckInCreate(custom_fields={"bedtime": "23:30"})

        conflicts = detect_merge_conflicts(existing, incoming)

        assert len(conflicts) == 1
        assert conflicts[0].field == "bedtime"

    def test_ignores_meals_and_untracked_factors_during_conflict_checks(self) -> None:
        existing = CheckIn(
            episode_details={},
            custom_fields={
                "meals": [{"type": "breakfast", "food": "Toast"}],
                "meals_count": 1,
                "untracked_factors": [{"name": "caffeine", "value": "2 cups"}],
            },
        )
        incoming = CheckInCreate(
            custom_fields={
                "meals": [{"type": "lunch", "food": "Soup"}],
                "meals_count": 1,
                "untracked_factors": [{"name": "weather", "value": "storm"}],
            }
        )

        conflicts = detect_merge_conflicts(existing, incoming)

        assert conflicts == []

    def test_returns_no_conflict_when_same_episode_adds_new_detail_keys(self) -> None:
        existing = CheckIn(
            episode_status="migraine",
            episode_details={"nausea": True},
            custom_fields={},
        )
        incoming = CheckInCreate(
            episode_status="migraine",
            episode_details={"medication_taken": True},
        )

        conflicts = detect_merge_conflicts(existing, incoming)

        assert conflicts == []

    def test_flags_specific_field_when_same_episode_detail_key_differs(self) -> None:
        existing = CheckIn(
            episode_status="migraine",
            episode_details={"nausea": False},
            custom_fields={},
        )
        incoming = CheckInCreate(
            episode_status="migraine",
            episode_details={"nausea": True},
        )

        conflicts = detect_merge_conflicts(existing, incoming)

        assert len(conflicts) == 1
        assert conflicts[0].field == "nausea"

    def test_skips_episode_detail_conflicts_when_episode_status_changes(self) -> None:
        existing = CheckIn(
            episode_status="headache",
            episode_details={"intensity": "light"},
            custom_fields={},
        )
        incoming = CheckInCreate(
            episode_status="migraine",
            episode_details={"nausea": True},
        )

        conflicts = detect_merge_conflicts(existing, incoming)

        assert len(conflicts) == 1
        assert conflicts[0].field == "episode_status"


class TestMergeEpisodeDetails:
    def test_merges_non_overlapping_details_for_same_episode_status(self) -> None:
        merged = merge_episode_details(
            existing_status="migraine",
            existing_details={"nausea": True},
            incoming_status="migraine",
            incoming_details={"medication_taken": True},
        )

        assert merged == {"nausea": True, "medication_taken": True}

    def test_replaces_old_details_when_episode_status_changes(self) -> None:
        merged = merge_episode_details(
            existing_status="headache",
            existing_details={"intensity": "medium"},
            incoming_status="migraine",
            incoming_details={"nausea": True},
        )

        assert merged == {"nausea": True}

    def test_clears_episode_details_when_status_changes_to_crystal_clear(self) -> None:
        merged = merge_episode_details(
            existing_status="migraine",
            existing_details={"nausea": True},
            incoming_status="crystal_clear",
            incoming_details={},
        )

        assert merged == {}


class TestMergeCustomFields:
    def test_preserves_unrelated_existing_fields_and_adds_new_ones(self) -> None:
        merged = merge_custom_fields(
            existing_custom={"bedtime": "22:30"},
            incoming_custom={"water_litres": 2.0},
            meals_mode="append",
        )

        assert merged == {"bedtime": "22:30", "water_litres": 2.0}

    def test_appends_meals_and_updates_meals_count(self) -> None:
        breakfast = {"type": "breakfast", "food": "Toast"}
        lunch = {"type": "lunch", "food": "Soup"}

        merged = merge_custom_fields(
            existing_custom={"meals": [breakfast], "meals_count": 1},
            incoming_custom={"meals": [lunch], "meals_count": 1},
            meals_mode="append",
        )

        assert merged["meals"] == [breakfast, lunch]
        assert merged["meals_count"] == 2

    def test_replaces_meals_when_meals_mode_is_replace(self) -> None:
        breakfast = {"type": "breakfast", "food": "Toast"}
        brunch = {"type": "brunch", "food": "Eggs"}

        merged = merge_custom_fields(
            existing_custom={"meals": [breakfast], "meals_count": 1},
            incoming_custom={"meals": [brunch], "meals_count": 1},
            meals_mode="replace",
        )

        assert merged["meals"] == [brunch]
        assert merged["meals_count"] == 1

    def test_appends_untracked_factors_without_overwriting_earlier_ones(self) -> None:
        first_factor = {"name": "caffeine", "value": "2 cups"}
        second_factor = {"name": "weather", "value": "storm"}

        merged = merge_custom_fields(
            existing_custom={"untracked_factors": [first_factor]},
            incoming_custom={"untracked_factors": [second_factor]},
            meals_mode="append",
        )

        assert merged["untracked_factors"] == [first_factor, second_factor]
