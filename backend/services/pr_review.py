"""The AI review behind the PR Review workflow."""
from __future__ import annotations

from typing import List, Literal

from pydantic import BaseModel

from models import FileEntry
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format
from services.repo_context import repository_context
from services.security_foundation import redact_sensitive_content


class PRFinding(BaseModel):
    area: Literal["Security", "Performance", "Tests", "Structure", "Duplicate code"]
    severity: Literal["Critical", "High", "Medium", "Low"]
    file: str
    problem: str
    recommendation: str


class PRReview(BaseModel):
    findings: List[PRFinding]


def review_files(files: List[FileEntry]) -> List[dict]:
    if USE_MOCK:
        return [{
            "area": "Security",
            "severity": "High",
            "file": files[0].name if files else "",
            "problem": "Demo mode: this is a sample finding, not a review of your code.",
            "recommendation": "Turn demo mode off to get a real review.",
        }]
    safe = [FileEntry(name=f.name, content=redact_sensitive_content(f.content).content) for f in files]
    prompt = f"""
You are a senior engineer reviewing these files before they are merged.
Look for security holes, slow code, missing tests, structural problems and duplicated code.
Report only problems you can see in the code below, most serious first, at most 12. Return an empty list if there are none.

{repository_context(safe, max_chars=4000)}

Respond ONLY with a valid JSON object:
{{"findings": [{{"area": "Security|Performance|Tests|Structure|Duplicate code", "severity": "Critical|High|Medium|Low", "file": "a file from the list", "problem": "string", "recommendation": "string"}}]}}
"""
    response = client.chat.completions.create(
        model=DEFAULT_GROQ_MODEL,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2,
        response_format=reply_format(PRReview),
    )
    result = extract_json_payload(response.choices[0].message.content)
    if not result:
        raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
    return PRReview(**result).model_dump()["findings"]
