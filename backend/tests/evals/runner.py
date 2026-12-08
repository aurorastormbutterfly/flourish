import argparse
import json
import subprocess
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

from app.ai.base import AIProviderError, LLMProviderProtocol
from app.ai.factory import create_llm_provider
from app.config import REPO_ROOT, load_settings
from app.services.extraction_service import extract_checkin_from_text

from tests.evals.scorer import CaseResult, CheckResult, EvalCase, evaluate_case

GOLDEN_DATASET_PATH = Path(__file__).resolve().parent / "golden_extraction_cases.json"
DEFAULT_REPORTS_DIR = REPO_ROOT / "docs" / "evals"


@dataclass(frozen=True)
class EvalSuiteReport:
    provider_label: str
    results: list[CaseResult]

    @property
    def passed_checks(self) -> int:
        count = 0
        for result in self.results:
            for check in result.checks:
                if check.passed:
                    count += 1
        return count

    @property
    def total_checks(self) -> int:
        count = 0
        for result in self.results:
            count += len(result.checks)
        return count

    @property
    def check_pass_rate(self) -> float:
        if self.total_checks == 0:
            return 0.0
        return self.passed_checks / self.total_checks

    @property
    def passed_cases(self) -> int:
        count = 0
        for result in self.results:
            if result.all_passed:
                count += 1
        return count

    def format_summary(self) -> str:
        lines = [
            f"=== Extraction Eval Report ({self.provider_label}) ===",
            (
                f"Checks passed: {self.passed_checks}/{self.total_checks} "
                f"({self.check_pass_rate * 100:.1f}%)"
            ),
            "",
        ]
        for result in self.results:
            passed_in_case = len(result.checks) - len(result.failed_checks)
            status_tag = "PASS" if result.all_passed else "FAIL"
            lines.append(
                f"[{status_tag}] {result.case_id:<36} "
                f"{passed_in_case}/{len(result.checks)} checks"
            )
            for failure in result.failed_checks:
                lines.append(f"       - {failure.name}: {failure.detail}")
        return "\n".join(lines)

    def format_markdown(
        self,
        elapsed_seconds: float | None = None,
        run_timestamp: str | None = None,
        commit_sha: str | None = None,
    ) -> str:
        lines = [
            "# Extraction Eval Report",
            "",
            f"- **Provider:** `{self.provider_label}`",
        ]
        if run_timestamp is not None:
            lines.append(f"- **Run at:** {run_timestamp}")
        if commit_sha is not None:
            lines.append(f"- **Commit:** `{commit_sha}`")

        lines.extend(
            [
                (
                    f"- **Checks passed:** {self.passed_checks}/{self.total_checks} "
                    f"({self.check_pass_rate * 100:.1f}%)"
                ),
                f"- **Cases passed:** {self.passed_cases}/{len(self.results)}",
            ]
        )
        if elapsed_seconds is not None:
            lines.append(f"- **Duration:** {elapsed_seconds:.1f}s")

        lines.extend(
            [
                "",
                "| Case | Status | Checks | Failures |",
                "| --- | --- | --- | --- |",
            ]
        )

        for result in self.results:
            passed_in_case = len(result.checks) - len(result.failed_checks)
            status_tag = "PASS" if result.all_passed else "FAIL"
            if result.failed_checks:
                failure_notes: list[str] = []
                for failure in result.failed_checks:
                    safe_detail = failure.detail.replace("|", "\\|")
                    failure_notes.append(f"`{failure.name}`: {safe_detail}")
                failures_cell = "<br>".join(failure_notes)
            else:
                failures_cell = "None"

            lines.append(
                f"| `{result.case_id}` | {status_tag} | "
                f"{passed_in_case}/{len(result.checks)} | {failures_cell} |"
            )

        return "\n".join(lines) + "\n"


def load_golden_cases(dataset_path: Path = GOLDEN_DATASET_PATH) -> list[EvalCase]:
    raw_items = json.loads(dataset_path.read_text(encoding="utf-8"))
    cases: list[EvalCase] = []
    for item in raw_items:
        parsed_ranges: dict[str, tuple[float, float]] = {}
        for key_path, bounds in item.get("expected_ranges", {}).items():
            parsed_ranges[key_path] = (float(bounds[0]), float(bounds[1]))

        cases.append(
            EvalCase(
                id=item["id"],
                raw_text=item["raw_text"],
                expected_exact=item.get("expected_exact", {}),
                expected_ranges=parsed_ranges,
                forbidden_values=item.get("forbidden_values", {}),
                expected_min_counts=item.get("expected_min_counts", {}),
                expected_list_contains=item.get("expected_list_contains", {}),
            )
        )
    return cases


def run_extraction_evals(
    llm_provider: LLMProviderProtocol,
    *,
    provider_label: str,
    cases: list[EvalCase] | None = None,
) -> EvalSuiteReport:
    dataset = cases if cases is not None else load_golden_cases()
    results: list[CaseResult] = []

    for case in dataset:
        try:
            draft = extract_checkin_from_text(case.raw_text, llm_provider)
            results.append(evaluate_case(case, draft))
        except AIProviderError as error:
            results.append(
                CaseResult(
                    case_id=case.id,
                    checks=[
                        CheckResult(
                            name="provider:call",
                            passed=False,
                            detail=str(error),
                        )
                    ],
                )
            )

    return EvalSuiteReport(provider_label=provider_label, results=results)


def build_report_filename(
    provider_label: str,
    *,
    run_date: str,
    commit_sha: str | None = None,
) -> str:
    safe_label = provider_label.replace(":", "-").replace("/", "-").replace(" ", "-")
    if commit_sha:
        return f"{run_date}-{safe_label}-{commit_sha}.md"
    return f"{run_date}-{safe_label}.md"


def _get_short_commit_sha() -> str | None:
    try:
        result = subprocess.run(
            ["git", "rev-parse", "--short=5", "HEAD"],
            capture_output=True,
            text=True,
            check=False,
            cwd=REPO_ROOT,
        )
    except OSError:
        return None

    if result.returncode != 0:
        return None

    commit_sha = result.stdout.strip()
    return commit_sha or None


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Run Flourish free-text extraction evals against Ollama or AWS Bedrock."
    )
    parser.add_argument(
        "--provider",
        choices=["ollama", "bedrock"],
        default=None,
        help="Override LLM_PROVIDER from .env",
    )
    parser.add_argument(
        "--model",
        default=None,
        help="Override OLLAMA_MODEL or BEDROCK_MODEL_ID for this run",
    )
    parser.add_argument(
        "--markdown-output",
        default=None,
        help="Optional file path to save the report as a Markdown file",
    )
    parser.add_argument(
        "--save-report",
        action="store_true",
        help="Save a dated Markdown report in docs/evals/",
    )
    args = parser.parse_args()

    settings = load_settings()
    if args.provider:
        settings = settings.model_copy(update={"llm_provider": args.provider})
    if args.model:
        if settings.llm_provider == "bedrock":
            settings = settings.model_copy(update={"bedrock_model_id": args.model})
        else:
            settings = settings.model_copy(update={"ollama_model": args.model})

    model_name = (
        settings.bedrock_model_id
        if settings.llm_provider == "bedrock"
        else settings.ollama_model
    )
    provider_label = f"{settings.llm_provider}:{model_name}"
    llm_provider = create_llm_provider(settings)

    run_time = datetime.now(timezone.utc)
    run_timestamp = run_time.strftime("%Y-%m-%d %H:%M UTC")
    run_date = run_time.strftime("%Y-%m-%d")
    commit_sha = _get_short_commit_sha()

    started_at = time.perf_counter()
    report = run_extraction_evals(llm_provider, provider_label=provider_label)
    elapsed_seconds = time.perf_counter() - started_at

    print(report.format_summary())
    print(f"\nCompleted {len(report.results)} cases in {elapsed_seconds:.1f}s")

    output_path: Path | None = None
    if args.markdown_output:
        output_path = Path(args.markdown_output)
    elif args.save_report:
        filename = build_report_filename(
            provider_label,
            run_date=run_date,
            commit_sha=commit_sha,
        )
        output_path = DEFAULT_REPORTS_DIR / filename

    if output_path is not None:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_text(
            report.format_markdown(
                elapsed_seconds=elapsed_seconds,
                run_timestamp=run_timestamp,
                commit_sha=commit_sha,
            ),
            encoding="utf-8",
        )
        print(f"Markdown report written to {output_path}")


if __name__ == "__main__":
    main()
