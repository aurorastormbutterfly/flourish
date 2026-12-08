.PHONY: eval-ollama

eval-ollama:
	uv run --directory backend python -m tests.evals.runner --provider ollama --save-report
