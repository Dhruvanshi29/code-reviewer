from __future__ import annotations

import re
from dataclasses import dataclass


DANGEROUS_COMMAND_PATTERNS = [
    re.compile(r"\brm\s+-rf\b", re.IGNORECASE),
    re.compile(r"\b(?:DROP|TRUNCATE|ALTER)\s+(?:TABLE|DATABASE|SCHEMA)\b", re.IGNORECASE),
    re.compile(r"\bGRANT\s+ALL\b", re.IGNORECASE),
    re.compile(r"\bexec(?:ute)?\s*\(", re.IGNORECASE),
    re.compile(r"\b(?:xp_cmdshell|sp_executesql)\b", re.IGNORECASE),
    re.compile(r"\bcurl\b.{1,500}?\|\s*(?:sh|bash|zsh)\b", re.IGNORECASE),
    re.compile(r"\bwget\b.{1,500}?\|\s*(?:sh|bash|zsh)\b", re.IGNORECASE),
    re.compile(r"\bInvoke-Expression\b|\biex\s+\(", re.IGNORECASE),
    re.compile(r":\(\)\s*\{\s*:\|:&\s*\};:", re.IGNORECASE),  # fork bomb
    re.compile(r"\bmkfs(?:\.[a-z0-9]+)?\b", re.IGNORECASE),
    re.compile(r"\bdd\s+if=/dev/(?:zero|random|urandom)\b", re.IGNORECASE),
    re.compile(r">\s*/dev/sd[a-z]", re.IGNORECASE),
    re.compile(r"\bchmod\s+-R\s+777\b", re.IGNORECASE),
]
SENSITIVE_PATH_PATTERNS = [
    re.compile(r"(^|/)\.github/workflows/", re.IGNORECASE),
    re.compile(r"(^|/)migrations?/", re.IGNORECASE),
    re.compile(r"(^|/)\.env", re.IGNORECASE),
    re.compile(r"(^|/)dockerfile$", re.IGNORECASE),
    re.compile(r"(^|/)render\.yaml$", re.IGNORECASE),
]


@dataclass
class PatchStats:
    files_changed: int
    additions: int
    deletions: int


@dataclass
class ParsedDiffFile:
    path: str
    old_path: str
    additions: int
    deletions: int
    hunk_headers: list[str]
    added_lines: list[str]
    removed_lines: list[str]


def _is_code_path(path: str) -> bool:
    return any(
        path.lower().endswith(ext)
        for ext in (".py", ".ts", ".tsx", ".js", ".jsx", ".java", ".go", ".rb", ".rs", ".sh")
    )


def _extract_changed_files(patch: str) -> list[str]:
    return [diff_file.path for diff_file in parse_unified_diff(patch)]


def parse_unified_diff(patch: str) -> list[ParsedDiffFile]:
    files: list[ParsedDiffFile] = []
    current: ParsedDiffFile | None = None

    for line in patch.splitlines():
        if line.startswith("diff --git "):
            if current is not None:
                files.append(current)
            parts = line.split()
            old_path = parts[2].removeprefix("a/") if len(parts) >= 3 else ""
            new_path = parts[3].removeprefix("b/") if len(parts) >= 4 else old_path
            current = ParsedDiffFile(
                path=new_path,
                old_path=old_path,
                additions=0,
                deletions=0,
                hunk_headers=[],
                added_lines=[],
                removed_lines=[],
            )
            continue

        if current is None:
            continue
        if line.startswith("@@"):
            current.hunk_headers.append(line)
        elif line.startswith("+++ ") or line.startswith("--- "):
            continue
        elif line.startswith("+"):
            current.additions += 1
            current.added_lines.append(line[1:])
        elif line.startswith("-"):
            current.deletions += 1
            current.removed_lines.append(line[1:])

    if current is not None:
        files.append(current)
    return files


def _count_changes(patch: str) -> PatchStats:
    parsed_files = parse_unified_diff(patch)
    additions = sum(file.additions for file in parsed_files)
    deletions = sum(file.deletions for file in parsed_files)
    return PatchStats(
        files_changed=len(parsed_files),
        additions=additions,
        deletions=deletions,
    )


def _language_from_path(path: str) -> str:
    lower = path.lower()
    if lower.endswith(".py"):
        return "python"
    if lower.endswith((".ts", ".tsx", ".js", ".jsx")):
        return "typescript" if lower.endswith((".ts", ".tsx")) else "javascript"
    if lower.endswith(".java"):
        return "java"
    if lower.endswith(".sh"):
        return "shell"
    return "text"


def _line_introduces_structure(line: str, language: str) -> bool:
    stripped = line.strip()
    if language == "python":
        return stripped.startswith(("def ", "class ", "async def "))
    if language in {"typescript", "javascript"}:
        return any(token in stripped for token in ("function ", "=>", "class ", "export const ", "export function "))
    if language == "java":
        return any(token in stripped for token in ("class ", "public ", "private ", "protected "))
    if language == "shell":
        return stripped.startswith(("if ", "for ", "while ", "case "))
    return False


def _file_risk(diff_file: ParsedDiffFile) -> dict:
    reasons: list[str] = []
    score = 0.0
    language = _language_from_path(diff_file.path)

    if any(pattern.search(diff_file.path) for pattern in SENSITIVE_PATH_PATTERNS):
        score += 0.35
        reasons.append("Touches sensitive configuration or infrastructure path.")
    if diff_file.additions + diff_file.deletions > 120:
        score += 0.2
        reasons.append("Large file-level patch footprint.")
    if diff_file.deletions > max(20, diff_file.additions * 2):
        score += 0.15
        reasons.append("Deletion-heavy changes may hide destructive edits.")
    if _is_code_path(diff_file.path) and any(_line_introduces_structure(line, language) for line in diff_file.added_lines):
        score += 0.15
        reasons.append("Introduces structural code changes such as functions, classes, or control flow.")
    if any(pattern.search(line) for pattern in DANGEROUS_COMMAND_PATTERNS for line in diff_file.added_lines):
        score += 0.4
        reasons.append("Introduces dangerous command or SQL patterns.")
    if any("TODO" in line or "FIXME" in line for line in diff_file.added_lines):
        score += 0.05
        reasons.append("Adds TODO/FIXME markers in modified code.")

    normalized_score = round(min(score, 1.0), 2)
    if normalized_score >= 0.7:
        level = "critical"
    elif normalized_score >= 0.45:
        level = "high"
    elif normalized_score >= 0.2:
        level = "medium"
    else:
        level = "low"

    return {
        "path": diff_file.path,
        "language": language,
        "risk_score": normalized_score,
        "risk_level": level,
        "additions": diff_file.additions,
        "deletions": diff_file.deletions,
        "reasons": reasons or ["No strong file-level risk signals detected."],
        "hunks": diff_file.hunk_headers,
    }


def verify_patch_safety(patch: str) -> dict:
    parsed_files = parse_unified_diff(patch)
    changed_files = [diff_file.path for diff_file in parsed_files]
    stats = _count_changes(patch)
    file_risks = [_file_risk(diff_file) for diff_file in parsed_files]
    checks: list[dict] = []
    warnings: list[str] = []
    blocked_reasons: list[str] = []

    if not patch.strip():
        blocked_reasons.append("Patch content is empty.")

    if "GIT binary patch" in patch or "Binary files" in patch:
        blocked_reasons.append("Binary patch content is not allowed in auto-fix verification.")

    dangerous_matches = [
        pattern.pattern
        for pattern in DANGEROUS_COMMAND_PATTERNS
        if pattern.search(patch)
    ]
    if dangerous_matches:
        blocked_reasons.append("Patch introduces dangerous shell or SQL commands.")

    deleted_files = "deleted file mode" in patch or "+++ /dev/null" in patch
    if deleted_files:
        warnings.append("Patch deletes one or more files and should be reviewed carefully.")

    sensitive_files = [
        file_risk["path"]
        for file_risk in file_risks
        if file_risk["risk_level"] in {"high", "critical"} and any("sensitive" in reason.lower() for reason in file_risk["reasons"])
    ]
    if sensitive_files:
        warnings.append("Patch modifies sensitive infrastructure or configuration paths.")

    high_risk_files = [item["path"] for item in file_risks if item["risk_level"] in {"high", "critical"}]
    if high_risk_files:
        warnings.append("One or more files were scored as high-risk by syntax-aware diff analysis.")

    if stats.files_changed > 10:
        warnings.append("Patch touches more than 10 files, which is unusually broad for an auto-fix.")
    if stats.additions + stats.deletions > 400:
        warnings.append("Patch is large and may require manual review beyond auto-fix verification.")
    if stats.deletions > max(80, stats.additions * 2):
        warnings.append("Patch deletes substantially more code than it adds.")

    checks.extend(
        [
            {
                "name": "non_empty_patch",
                "passed": bool(patch.strip()),
                "severity": "high",
                "details": "Patch content was provided." if patch.strip() else "No patch content was provided.",
            },
            {
                "name": "dangerous_commands",
                "passed": not dangerous_matches,
                "severity": "critical",
                "details": "No dangerous command patterns detected." if not dangerous_matches else f"Detected patterns: {dangerous_matches}",
            },
            {
                "name": "binary_patch",
                "passed": "GIT binary patch" not in patch and "Binary files" not in patch,
                "severity": "critical",
                "details": "Patch is textual." if "GIT binary patch" not in patch and "Binary files" not in patch else "Binary patch payload detected.",
            },
            {
                "name": "sensitive_paths_review",
                "passed": not sensitive_files,
                "severity": "medium",
                "details": "No sensitive paths were modified." if not sensitive_files else f"Sensitive paths: {sensitive_files}",
            },
            {
                "name": "patch_scope",
                "passed": stats.files_changed <= 10 and (stats.additions + stats.deletions) <= 400,
                "severity": "medium",
                "details": f"Files changed: {stats.files_changed}, additions: {stats.additions}, deletions: {stats.deletions}",
            },
            {
                "name": "per_file_risk_review",
                "passed": not any(item["risk_level"] == "critical" for item in file_risks),
                "severity": "high",
                "details": "No critical per-file risk scores detected." if not any(item["risk_level"] == "critical" for item in file_risks) else f"Critical files: {[item['path'] for item in file_risks if item['risk_level'] == 'critical']}",
            },
        ]
    )

    risk_level = "low"
    if blocked_reasons:
        risk_level = "critical"
    elif warnings:
        risk_level = "medium"

    summary = "Patch passed verification checks." if not blocked_reasons else "Patch failed one or more safety checks."
    return {
        "verified": not blocked_reasons,
        "risk_level": risk_level,
        "summary": summary,
        "changed_files": changed_files,
        "stats": {
            "files_changed": stats.files_changed,
            "additions": stats.additions,
            "deletions": stats.deletions,
        },
        "file_risks": file_risks,
        "checks": checks,
        "warnings": warnings,
        "blocked_reasons": blocked_reasons,
    }
