from dataclasses import dataclass, field
from typing import Any

from app.schemas.extraction import CheckInExtractionResponse


# @dataclass automatically generates __init__, __repr__, and == for simple data containers.
# frozen=True makes instances read-only after creation so eval results cannot be mutated by mistake.
@dataclass(frozen=True)
class EvalCase:
    id: str
    raw_text: str
    # field(default_factory=dict) gives every new EvalCase its own fresh empty dictionary,
    # instead of accidentally sharing one mutable dictionary across all cases.
    expected_exact: dict[str, Any] = field(default_factory=dict)
    expected_ranges: dict[str, tuple[float, float]] = field(default_factory=dict)
    forbidden_values: dict[str, Any] = field(default_factory=dict)
    expected_min_counts: dict[str, int] = field(default_factory=dict)
    expected_list_contains: dict[str, list[dict[str, Any]]] = field(
        default_factory=dict
    )


@dataclass(frozen=True)
class CheckResult:
    name: str
    passed: bool
    detail: str


@dataclass(frozen=True)
class CaseResult:
    case_id: str
    checks: list[CheckResult]

    # @property lets callers read result.failed_checks like a plain attribute
    # rather than calling result.failed_checks() with parentheses.
    @property
    def failed_checks(self) -> list[CheckResult]:
        failed: list[CheckResult] = []
        for check in self.checks:
            if not check.passed:
                failed.append(check)
        return failed

    @property
    def all_passed(self) -> bool:
        return len(self.failed_checks) == 0


def _get_value_by_key_path(payload_as_dict: dict[str, Any], key_path: str) -> Any:
    current_value: Any = payload_as_dict
    for key_name in key_path.split("."):
        if isinstance(current_value, dict) and key_name in current_value:
            current_value = current_value[key_name]
        else:
            return None
    return current_value


def _check_exact_values(
    payload_as_dict: dict[str, Any],
    expected_exact: dict[str, Any],
) -> list[CheckResult]:
    results: list[CheckResult] = []
    for key_path, expected_value in expected_exact.items():
        actual_value = _get_value_by_key_path(payload_as_dict, key_path)
        results.append(
            CheckResult(
                name=f"exact:{key_path}",
                passed=actual_value == expected_value,
                detail=f"expected {expected_value!r}, got {actual_value!r}",
            )
        )
    return results


def _check_numeric_ranges(
    payload_as_dict: dict[str, Any],
    expected_ranges: dict[str, tuple[float, float]],
) -> list[CheckResult]:
    results: list[CheckResult] = []
    for key_path, (min_value, max_value) in expected_ranges.items():
        actual_value = _get_value_by_key_path(payload_as_dict, key_path)
        # In Python, bool is a subclass of int (True == 1), so reject booleans explicitly.
        is_number = isinstance(actual_value, (int, float)) and not isinstance(
            actual_value, bool
        )
        is_in_range = is_number and min_value <= actual_value <= max_value
        results.append(
            CheckResult(
                name=f"range:{key_path}",
                passed=is_in_range,
                detail=f"expected between {min_value} and {max_value}, got {actual_value!r}",
            )
        )
    return results


def _check_forbidden_values(
    payload_as_dict: dict[str, Any],
    forbidden_values: dict[str, Any],
) -> list[CheckResult]:
    results: list[CheckResult] = []
    for key_path, forbidden_value in forbidden_values.items():
        actual_value = _get_value_by_key_path(payload_as_dict, key_path)
        results.append(
            CheckResult(
                name=f"forbidden:{key_path}",
                passed=actual_value != forbidden_value,
                detail=f"must not be {forbidden_value!r}, got {actual_value!r}",
            )
        )
    return results


def _check_min_counts(
    payload_as_dict: dict[str, Any],
    expected_min_counts: dict[str, int],
) -> list[CheckResult]:
    results: list[CheckResult] = []
    for key_path, min_count in expected_min_counts.items():
        actual_value = _get_value_by_key_path(payload_as_dict, key_path)
        actual_count = len(actual_value) if isinstance(actual_value, list) else 0
        results.append(
            CheckResult(
                name=f"min_count:{key_path}",
                passed=actual_count >= min_count,
                detail=f"expected at least {min_count} items, got {actual_count}",
            )
        )
    return results


def _dict_matches_subset(
    candidate: Any,
    expected_subset: dict[str, Any],
) -> bool:
    if not isinstance(candidate, dict):
        return False
    for expected_key, expected_value in expected_subset.items():
        if candidate.get(expected_key) != expected_value:
            return False
    return True


def _list_has_matching_item(
    items: list[Any],
    expected_subset: dict[str, Any],
) -> bool:
    for candidate in items:
        if _dict_matches_subset(candidate, expected_subset):
            return True
    return False


def _check_list_contains(
    payload_as_dict: dict[str, Any],
    expected_list_contains: dict[str, list[dict[str, Any]]],
) -> list[CheckResult]:
    results: list[CheckResult] = []
    for key_path, expected_items in expected_list_contains.items():
        actual_list = _get_value_by_key_path(payload_as_dict, key_path)
        items_to_search = actual_list if isinstance(actual_list, list) else []

        for expected_item in expected_items:
            results.append(
                CheckResult(
                    name=f"list_contains:{key_path}",
                    passed=_list_has_matching_item(items_to_search, expected_item),
                    detail=f"expected item matching {expected_item!r}, got {items_to_search!r}",
                )
            )
    return results


def evaluate_case(
    case: EvalCase,
    output: CheckInExtractionResponse,
) -> CaseResult:
    payload_as_dict = output.model_dump()
    checks: list[CheckResult] = []
    checks.extend(_check_exact_values(payload_as_dict, case.expected_exact))
    checks.extend(_check_numeric_ranges(payload_as_dict, case.expected_ranges))
    checks.extend(_check_forbidden_values(payload_as_dict, case.forbidden_values))
    checks.extend(_check_min_counts(payload_as_dict, case.expected_min_counts))
    checks.extend(_check_list_contains(payload_as_dict, case.expected_list_contains))
    return CaseResult(case_id=case.id, checks=checks)
