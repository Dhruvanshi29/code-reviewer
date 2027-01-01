import difflib
import json
import re

from services.groq_config import DEFAULT_GROQ_MODEL, LLMUnavailableError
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


def _parse_reply(reply: str | None, original: str) -> tuple[str, str]:
    """Return (fixed file, commit message). The file is "" when there is none."""
    text = reply or ""
    # First fence to last fence, so a file that contains fences survives.
    block = re.search(r"^```[^\n]*\n(.*)^```[ \t]*$", text, re.DOTALL | re.MULTILINE)
    if not block or not block.group(1).strip():
        return "", ""
    message = re.search(r"^\W*COMMIT\W*:\s*(.+)$", text[: block.start()], re.MULTILINE)
    newline = "\n" if original.endswith("\n") else ""
    return block.group(1).rstrip("\n") + newline, message.group(1).strip() if message else ""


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

Reply with one COMMIT line, then the complete fixed file in a single code block:
COMMIT: <one line>
```
<the complete fixed file>
```
"""
    for _attempt in range(2):
        response = client.chat.completions.create(
            model=DEFAULT_GROQ_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.1,
        )
        fixed, message = _parse_reply(response.choices[0].message.content, masked)
        if fixed:
            break
    else:
        raise LLMUnavailableError("The AI did not return a usable fix. Please try again.")
    fixed = unmask_secrets(fixed, originals)
    return {
        "fixed_code": fixed,
        "patch": _diff(code, fixed),
        "commit_message": message or f"fix: {issue.get('problem', 'code issue')}",
    }
