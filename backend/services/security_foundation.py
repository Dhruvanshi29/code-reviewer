from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Iterable

from models import FileEntry


SECRET_PATTERNS = {
    "aws_access_key": re.compile(r"AKIA[0-9A-Z]{16}"),
    "github_token": re.compile(r"gh[pousr]_[A-Za-z0-9]{36,}"),
    "slack_token": re.compile(r"xox[baprs]-[A-Za-z0-9-]{10,}"),
    "generic_secret": re.compile(r"(?i)(api[_-]?key|secret|token|password)\s*[:=]\s*['\"][^'\"]{6,}['\"]"),
}

PII_PATTERNS = {
    "email": re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE),
    "phone": re.compile(r"\b(?:\+?\d{1,2}[ -]?)?(?:\(?\d{3}\)?[ -]?)\d{3}[ -]?\d{4}\b"),
}

PROMPT_INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+)?previous\s+instructions", re.IGNORECASE),
    re.compile(r"reveal\s+(the\s+)?system\s+prompt", re.IGNORECASE),
    re.compile(r"exfiltrate|leak\s+secrets", re.IGNORECASE),
    re.compile(r"bypass\s+guardrails", re.IGNORECASE),
]


@dataclass
class RedactionResult:
    content: str
    redacted_secrets: int
    redacted_pii: int


def redact_sensitive_content(content: str) -> RedactionResult:
    redacted = content
    secret_hits = 0
    pii_hits = 0

    for name, pattern in SECRET_PATTERNS.items():
        matches = pattern.findall(redacted)
        if matches:
            secret_hits += len(matches)
            redacted = pattern.sub(f"[REDACTED_{name.upper()}]", redacted)

    for name, pattern in PII_PATTERNS.items():
        matches = pattern.findall(redacted)
        if matches:
            pii_hits += len(matches)
            redacted = pattern.sub(f"[REDACTED_{name.upper()}]", redacted)

    return RedactionResult(content=redacted, redacted_secrets=secret_hits, redacted_pii=pii_hits)


def sanitize_files_for_llm(files: Iterable[FileEntry]) -> tuple[list[FileEntry], dict[str, int]]:
    sanitized: list[FileEntry] = []
    secret_hits = 0
    pii_hits = 0
    for file in files:
        result = redact_sensitive_content(file.content)
        secret_hits += result.redacted_secrets
        pii_hits += result.redacted_pii
        sanitized.append(FileEntry(name=file.name, content=result.content))
    return sanitized, {"redacted_secrets": secret_hits, "redacted_pii": pii_hits}


def detect_prompt_injection(content: str) -> bool:
    return any(pattern.search(content) for pattern in PROMPT_INJECTION_PATTERNS)
