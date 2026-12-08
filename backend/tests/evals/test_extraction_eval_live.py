import pytest

from app.ai.factory import create_llm_provider
from app.config import load_settings

from tests.evals.runner import run_extraction_evals

MINIMUM_CHECK_PASS_RATE = 0.75


class TestLiveExtractionEval:
    @pytest.mark.eval
    def test_live_extraction_meets_minimum_accuracy_threshold(self) -> None:
        settings = load_settings()
        model_name = (
            settings.bedrock_model_id
            if settings.llm_provider == "bedrock"
            else settings.ollama_model
        )
        provider_label = f"{settings.llm_provider}:{model_name}"
        llm_provider = create_llm_provider(settings)

        report = run_extraction_evals(llm_provider, provider_label=provider_label)
        print("\n" + report.format_summary())

        assert report.check_pass_rate >= MINIMUM_CHECK_PASS_RATE, (
            f"Extraction eval pass rate {report.check_pass_rate * 100:.1f}% "
            f"fell below {MINIMUM_CHECK_PASS_RATE * 100:.0f}% threshold."
        )
