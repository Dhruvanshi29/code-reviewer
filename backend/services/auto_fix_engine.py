import json
from services.groq_config import DEFAULT_GROQ_MODEL, extract_json_payload

def get_mock_auto_fix(code: str, issue: dict) -> dict:
    lines = code.split('\n')
    line_num = issue.get("line", 1) - 1
    patch = ""
    
    if 0 <= line_num < len(lines):
        original_line = lines[line_num]
        suggested_fix = issue.get("suggestion", "# fixed code")
        lines[line_num] = suggested_fix
        patch = f"--- a/file.py\n+++ b/file.py\n@@ -{line_num+1},1 +{line_num+1},1 @@\n-{original_line}\n+{suggested_fix}"
    
    return {
        "fixed_code": "\n".join(lines),
        "patch": patch,
        "commit_message": f"fix: resolve {issue.get('problem', 'code issue')}"
    }

def generate_auto_fix(code: str, issue: dict, use_mock: bool, client=None) -> dict:
    if use_mock or not client:
        return get_mock_auto_fix(code, issue)
    
    # Real LLM call for root cause analysis and fix generation
    prompt = f"""You are an AI Auto Fix Engine.
Given this code and issue, generate a fixed version, a unified diff patch, and a commit message.

Issue: {json.dumps(issue)}
Code:
```
{code}
```

Return ONLY a valid JSON object:
{{
  "fixed_code": "...",
  "patch": "...",
  "commit_message": "..."
}}
"""
    try:
        response = client.chat.completions.create(
            model=DEFAULT_GROQ_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.1
        )
        content = response.choices[0].message.content or "{}"
        result = extract_json_payload(content)
        if not result:
            return get_mock_auto_fix(code, issue)
        return result
    except Exception:
        return get_mock_auto_fix(code, issue)
