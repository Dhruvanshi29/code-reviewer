from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Iterable

from models import FileEntry


SECRET_PATTERNS = {
    "aws_access_key": re.compile(r"\b(?:AKIA|ASIA|AIDA|AROA|AIPA|ANPA|ANVA|ABIA|ACCA)[0-9A-Z]{16}\b"),
    "aws_secret_key": re.compile(r"(?i)aws(?:.{0,20})?(?:secret|private)[_-]?(?:access)?[_-]?key\s*[:=]\s*['\"]?([A-Za-z0-9/+=]{40})['\"]?"),
    "gcp_key": re.compile(r"\"private_key_id\"\s*:\s*\"[a-f0-9]{40}\""),
    "github_token": re.compile(r"\bgh[pousr]_[A-Za-z0-9]{36,}\b"),
    "gitlab_token": re.compile(r"\bglpat-[A-Za-z0-9_-]{20,}\b"),
    "slack_token": re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}\b"),
    "slack_webhook": re.compile(r"https://hooks\.slack\.com/services/T[A-Z0-9]+/B[A-Z0-9]+/[A-Za-z0-9]+"),
    "stripe_key": re.compile(r"\b(?:sk|pk|rk)_(?:test|live)_[A-Za-z0-9]{16,}\b"),
    "openai_key": re.compile(r"\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b"),
    "anthropic_key": re.compile(r"\bsk-ant-[A-Za-z0-9_-]{20,}\b"),
    "nvidia_key": re.compile(r"\bnvapi-[A-Za-z0-9_-]{40,}\b"),
    "google_api_key": re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b"),
    "jwt_token": re.compile(r"(?<![A-Za-z0-9_-])eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b"),
    "private_key_block": re.compile(r"-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY(?: BLOCK)?-----(?:(?!-----BEGIN)[\s\S])+?-----END (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY(?: BLOCK)?-----"),
    "connection_string": re.compile(r"(?i)(?:postgres|postgresql|mysql|mongodb(?:\+srv)?|redis|amqp|mssql)://[^\s'\"<>:@/]{0,128}:[^\s'\"<>@]{1,256}@[^\s'\"<>/]+"),
    "generic_secret": re.compile(
        r"(?i)\b(?:api[_-]?key|secret|token|password|passwd|passphrase|access[_-]?key|client[_-]?secret|refresh[_-]?token)\b"
        r"\s*[:=]\s*(?:['\"][^'\"\r\n]{4,}['\"]|[^\s,;#]{4,})"
    ),
}

PII_PATTERNS = {
    "email": re.compile(r"(?<![A-Z0-9._%+-])[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE),
    "phone": re.compile(r"\b(?:\+?\d{1,2}[ -]?)?(?:\(?\d{3}\)?[ -]?)\d{3}[ -]?\d{4}\b"),
    "ssn": re.compile(r"\b\d{3}-\d{2}-\d{4}\b"),
    "credit_card": re.compile(r"\b(?:4\d{3}|5[1-5]\d{2}|3[47]\d{2}|6(?:011|5\d{2}))[ -]?\d{4}[ -]?\d{4}[ -]?\d{4}\b"),
    "ipv4_private_omit": re.compile(r"^$"),  # placeholder; keep IP addresses (not sensitive by default)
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
    injection_hits = 0
    for file in files:
        result = redact_sensitive_content(file.content)
        secret_hits += result.redacted_secrets
        pii_hits += result.redacted_pii
        content = result.content
        if detect_prompt_injection(content):
            injection_hits += 1
            # Neutralize injection markers so downstream LLM cannot execute them.
            for pattern in PROMPT_INJECTION_PATTERNS:
                content = pattern.sub("[REDACTED_INJECTION]", content)
        sanitized.append(FileEntry(name=file.name, content=content))
    return sanitized, {
        "redacted_secrets": secret_hits,
        "redacted_pii": pii_hits,
        "redacted_prompt_injections": injection_hits,
    }


def detect_prompt_injection(content: str) -> bool:
    return any(pattern.search(content) for pattern in PROMPT_INJECTION_PATTERNS)


def mask_secrets(content: str) -> tuple[str, dict[str, str]]:
    """Swap secrets for unique markers so they can be put back afterwards.

    Used when the model returns edited code: a one-way redaction would leave
    "[REDACTED...]" in the user's source.
    """
    originals: dict[str, str] = {}

    def _swap(match: re.Match[str]) -> str:
        marker = f"__MASKED_{len(originals) + 1}__"
        originals[marker] = match.group(0)
        return marker

    masked = content
    for pattern in SECRET_PATTERNS.values():
        masked = pattern.sub(_swap, masked)
    return masked, originals


def unmask_secrets(content: str, originals: dict[str, str]) -> str:
    # Reverse order: a later marker may wrap an earlier one.
    for marker, original in reversed(originals.items()):
        content = content.replace(marker, original)
    return content
