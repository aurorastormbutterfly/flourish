from app.schemas.extraction import FreeTextLLMOutput

from tests.evals.runner import (
    EvalSuiteReport,
    load_golden_cases,
    run_extraction_evals,
)
from tests.evals.scorer import CaseResult, CheckResult, EvalCase
from tests.fakes import FakeLLMProvider


class TestGoldenDatasetLoading:
    def test_loads_ten_cases_from_golden_json(self) -> None:
        cases = load_golden_cases()

        assert len(cases) == 10

    def test_every_golden_case_has_a_unique_id(self) -> None:
        cases = load_golden_cases()

        all_case_ids: list[str] = []
        for case in cases:
            all_case_ids.append(case.id)

        unique_case_ids = set(all_case_ids)
        assert len(unique_case_ids) == len(all_case_ids)

    def test_every_golden_case_has_non_empty_note_text(self) -> None:
        cases = load_golden_cases()

        for case in cases:
            assert case.raw_text.strip() != ""


class TestEvalSuiteReport:
    def test_calculates_passed_checks_and_pass_rate(self) -> None:
        passing_case = CaseResult(
            case_id="case_one",
            checks=[
                CheckResult(
                    name="exact:episode_status",
                    passed=True,
                    detail="expected 'migraine', got 'migraine'",
                )
            ],
        )
        failing_case = CaseResult(
            case_id="case_two",
            checks=[
                CheckResult(
                    name="exact:pain_severity",
                    passed=False,
                    detail="expected 7, got 10",
                )
            ],
        )

        report = EvalSuiteReport(
            provider_label="test-provider",
            results=[passing_case, failing_case],
        )

        assert report.passed_checks == 1
        assert report.total_checks == 2
        assert report.check_pass_rate == 0.5

    def test_format_summary_includes_provider_and_percentage(self) -> None:
        passing_case = CaseResult(
            case_id="case_one",
            checks=[
                CheckResult(
                    name="exact:episode_status",
                    passed=True,
                    detail="expected 'migraine', got 'migraine'",
                )
            ],
        )
        failing_case = CaseResult(
            case_id="case_two",
            checks=[
                CheckResult(
                    name="exact:pain_severity",
                    passed=False,
                    detail="expected 7, got 10",
                )
            ],
        )

        report = EvalSuiteReport(
            provider_label="test-provider",
            results=[passing_case, failing_case],
        )

        summary = report.format_summary()
        assert "test-provider" in summary
        assert "50.0%" in summary

    def test_format_summary_lists_failed_case_and_reason(self) -> None:
        failing_case = CaseResult(
            case_id="case_two",
            checks=[
                CheckResult(
                    name="exact:pain_severity",
                    passed=False,
                    detail="expected 7, got 10",
                )
            ],
        )

        report = EvalSuiteReport(
            provider_label="test-provider",
            results=[failing_case],
        )

        summary = report.format_summary()
        assert "case_two" in summary
        assert "expected 7, got 10" in summary


class TestRunExtractionEvals:
    def test_scores_provider_output_for_each_case(self) -> None:
        case = EvalCase(
            id="simple_migraine",
            raw_text="Irrelevant - FakeLLMProvider ignores the note text and returns its preset output.",
            expected_exact={"episode_status": "migraine", "pain_severity": 7},
        )
        fake_provider = FakeLLMProvider(
            output=FreeTextLLMOutput(episode_status="migraine", pain_severity=7)
        )

        report = run_extraction_evals(
            fake_provider,
            provider_label="test-provider",
            cases=[case],
        )

        assert report.passed_checks == 2
        assert report.total_checks == 2
