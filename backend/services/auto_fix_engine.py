import difflib
import json

from services.groq_config import DEFAULT_GROQ_MODEL, LLMUnavailableError, extract_json_payload
from services.security_foundation import mask_secrets, unmask_secrets


def _diff(before: str, after: str) -> str:
    return "\n".join(
        difflib.unified_diff(before.splitlines(), after.splitlines(), "a/file", "b/file", lineterm="")
    )


def get_mock_auto_fix(code: str, issue: dict) -> dict:
    """Demo mode: annotate the line instead of overwriting working code."""
    lines = code.split("\n")
    index = max(0, min(int(issue.get("line") or 1) - 1, len(lines) - 1))
    indent = lines[index][: len(lines[index]) - len(lines[index].lstrip())]
    lines.insert(index, f"{indent}# FIX: {issue.get('suggestion', 'review this line')}")
    fixed = "\n".join(lines)
    return {
        "fixed_code": fixed,
        "patch": _diff(code, fixed),
        "commit_message": f"fix: resolve {issue.get('problem', 'code issue')}",
    }


def generate_auto_fix(code: str, issue: dict, use_mock: bool, client=None) -> dict:
    if use_mock or not client:
        return get_mock_auto_fix(code, issue)

    masked, originals = mask_secrets(code)
    prompt = f"""You are an AI Auto Fix Engine.
Fix the issue below in this code. Change only what the fix needs and return the complete file.
Keep every __MASKED_n__ marker exactly as it is unless the fix removes that value.

Issue: {json.dumps(issue)}
Code:
```
{masked}
```

Return ONLY a valid JSON object:
{{
  "fixed_code": "<the complete fixed file>",
  "commit_message": "<one line>"
}}
"""
    response = client.chat.completions.create(
        model=DEFAULT_GROQ_MODEL,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.1,
    )
    result = extract_json_payload(response.choices[0].message.content)
    fixed = result.get("fixed_code")
    if not isinstance(fixed, str) or not fixed.strip():
        raise LLMUnavailableError("The AI did not return a usable fix. Please try again.")
    fixed = unmask_secrets(fixed, originals)
    return {
        "fixed_code": fixed,
        "patch": _diff(code, fixed),
        "commit_message": str(result.get("commit_message") or f"fix: {issue.get('problem', 'code issue')}"),
    }
