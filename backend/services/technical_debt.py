import json

from models import TechnicalDebtResponse
from services.groq_config import DEFAULT_GROQ_MODEL, LLMUnavailableError, extract_json_payload, reply_format
from services.repo_context import repository_context


def get_mock_technical_debt() -> dict:
    return {
        "maintainability_score": 7.5,
        "code_quality_score": 8.0,
        "complexity_score": 6.5,
        "testability_score": 5.0,
        "security_score": 7.0,
        "overall_health_score": 6.8,
        "top_issues": [
            "Missing Unit Tests in core modules",
            "Duplicate Business Logic in handlers",
            "Large Service Classes",
            "Hardcoded Secrets in config",
            "Circular Imports in utilities"
        ]
    }


def analyze_technical_debt(files: list, intelligence: dict, use_mock: bool, client=None) -> dict:
    if use_mock or not client:
        return get_mock_technical_debt()

    prompt = f"""You are an AI Tech Lead.
Analyze the following codebase and determine the technical debt scores (10 is best).

Intelligence: {json.dumps(intelligence)}

{repository_context(files)}

Return ONLY a valid JSON object:
{{
  "maintainability_score": <float 0-10>,
  "code_quality_score": <float 0-10>,
  "complexity_score": <float 0-10>,
  "testability_score": <float 0-10>,
  "security_score": <float 0-10>,
  "overall_health_score": <float 0-10>,
  "top_issues": ["Issue 1", "Issue 2", "Issue 3", "Issue 4", "Issue 5"]
}}
"""
    response = client.chat.completions.create(
        model=DEFAULT_GROQ_MODEL,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2,
        response_format=reply_format(TechnicalDebtResponse),
    )
    content = response.choices[0].message.content or "{}"
    result = extract_json_payload(content)
    if not result:
        raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
    return result
