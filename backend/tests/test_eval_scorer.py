from app.schemas.extraction import CheckInExtractionResponse

from tests.evals.scorer import CheckResult, EvalCase, evaluate_case


class TestExactFieldChecks:
    def test_passes_when_exact_expected_fields_match(self) -> None:
        case = EvalCase(
            id="clean_migraine",
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            expected_exact={
                "episode_status": "migraine",
                "pain_severity": 7,
                "episode_details.nausea": True,
            },
        )

        dummyResponse = CheckInExtractionResponse(
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            episode_status="migraine",
            pain_severity=7,
            episode_details={"nausea": True},
        )

        result = evaluate_case(case, dummyResponse)

        assert result.case_id == "clean_migraine"
        assert len(result.checks) == 3
        assert result.all_passed is True

    def test_reports_failure_when_field_value_differs(self) -> None:
        case = EvalCase(
            id="clean_migraine",
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            expected_exact={
                "episode_status": "migraine",
                "pain_severity": 7,
                "episode_details.nausea": True,
            },
        )

        # pain_severity is wrong (10 instead of 7); the other two fields match.
        dummyResponse = CheckInExtractionResponse(
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            episode_status="migraine",
            pain_severity=10,
            episode_details={"nausea": True},
        )

        result = evaluate_case(case, dummyResponse)

        assert result.all_passed is False
        assert result.failed_checks == [
            CheckResult(
                name="exact:pain_severity",
                passed=False,
                detail="expected 7, got 10",
            )
        ]

    def test_reports_failure_when_expected_field_is_missing(self) -> None:
        case = EvalCase(
            id="clean_migraine",
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            expected_exact={
                "episode_status": "migraine",
                "pain_severity": 7,
                "episode_details.nausea": True,
            },
        )

        # nausea was omitted from episode_details; the other two fields match.
        dummyResponse = CheckInExtractionResponse(
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            episode_status="migraine",
            pain_severity=7,
            episode_details={},
        )

        result = evaluate_case(case, dummyResponse)

        assert result.all_passed is False
        assert result.failed_checks == [
            CheckResult(
                name="exact:episode_details.nausea",
                passed=False,
                detail="expected True, got None",
            )
        ]


class TestRangeAndHallucinationChecks:
    def test_passes_when_numeric_value_is_within_expected_range(self) -> None:
        case = EvalCase(
            id="estimated_pain_in_range",
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            expected_ranges={"pain_severity": (7, 10)},
        )

        dummyResponse = CheckInExtractionResponse(
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            episode_status="migraine",
            pain_severity=9,
        )

        result = evaluate_case(case, dummyResponse)

        assert len(result.checks) == 1
        assert result.failed_checks == []

    def test_reports_failure_when_numeric_value_is_outside_expected_range(
        self,
    ) -> None:
        case = EvalCase(
            id="estimated_pain_out_of_range",
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            expected_ranges={"pain_severity": (7, 10)},
        )

        dummyResponse = CheckInExtractionResponse(
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            episode_status="migraine",
            pain_severity=4,
        )

        result = evaluate_case(case, dummyResponse)

        assert result.all_passed is False
        assert result.failed_checks == [
            CheckResult(
                name="range:pain_severity",
                passed=False,
                detail="expected between 7 and 10, got 4",
            )
        ]

    def test_passes_when_forbidden_hallucinated_value_is_absent(self) -> None:
        case = EvalCase(
            id="no_hallucinated_vomiting",
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            forbidden_values={"episode_details.vomiting": True},
        )

        dummyResponse = CheckInExtractionResponse(
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            episode_status="migraine",
            episode_details={"nausea": True},
        )

        result = evaluate_case(case, dummyResponse)

        assert len(result.checks) == 1
        assert result.failed_checks == []

    def test_reports_failure_when_forbidden_hallucinated_value_is_present(
        self,
    ) -> None:
        case = EvalCase(
            id="hallucinated_vomiting",
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            forbidden_values={"episode_details.vomiting": True},
        )

        dummyResponse = CheckInExtractionResponse(
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            episode_status="migraine",
            episode_details={"nausea": True, "vomiting": True},
        )

        result = evaluate_case(case, dummyResponse)

        assert result.all_passed is False
        assert result.failed_checks == [
            CheckResult(
                name="forbidden:episode_details.vomiting",
                passed=False,
                detail="must not be True, got True",
            )
        ]


class TestCollectionChecks:
    def test_passes_when_list_meets_expected_min_count(self) -> None:
        case = EvalCase(
            id="meals_min_count_pass",
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            expected_min_counts={"custom_fields.meals": 1},
        )

        dummyResponse = CheckInExtractionResponse(
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            custom_fields={
                "meals": [{"type": "breakfast", "description": "Porridge"}],
            },
        )

        result = evaluate_case(case, dummyResponse)

        assert len(result.checks) == 1
        assert result.failed_checks == []

    def test_reports_failure_when_list_is_below_expected_min_count(self) -> None:
        case = EvalCase(
            id="meals_min_count_fail",
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            expected_min_counts={"custom_fields.meals": 1},
        )

        dummyResponse = CheckInExtractionResponse(
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            custom_fields={},
        )

        result = evaluate_case(case, dummyResponse)

        assert result.all_passed is False
        assert result.failed_checks == [
            CheckResult(
                name="min_count:custom_fields.meals",
                passed=False,
                detail="expected at least 1 items, got 0",
            )
        ]

    def test_passes_when_list_contains_expected_matching_item(self) -> None:
        case = EvalCase(
            id="medication_match_pass",
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            expected_list_contains={
                "episode_details.medications": [{"category": "triptan"}]
            },
        )

        dummyResponse = CheckInExtractionResponse(
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            episode_status="migraine",
            episode_details={
                "medication_taken": True,
                "medications": [{"category": "triptan", "name": "Sumatriptan"}],
            },
        )

        result = evaluate_case(case, dummyResponse)

        assert len(result.checks) == 1
        assert result.failed_checks == []

    def test_reports_failure_when_list_does_not_contain_expected_item(self) -> None:
        case = EvalCase(
            id="medication_match_fail",
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            expected_list_contains={
                "episode_details.medications": [{"category": "triptan"}]
            },
        )

        dummyResponse = CheckInExtractionResponse(
            raw_text="Irrelevant - no real call made, so user input details don't matter for these tests",
            episode_status="migraine",
            episode_details={},
        )

        result = evaluate_case(case, dummyResponse)

        assert result.all_passed is False
        assert result.failed_checks == [
            CheckResult(
                name="list_contains:episode_details.medications",
                passed=False,
                detail="expected item matching {'category': 'triptan'}, got []",
            )
        ]
