from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable, Optional

from models import FileEntry
from platform_schemas import EvidenceRecord


@dataclass
class EvidenceMatch:
    file_path: str
    line_start: Optional[int]
    line_end: Optional[int]
    snippet: str
    relevance_score: float


def _find_snippet(content: str, needle: str) -> tuple[Optional[int], Optional[int], str]:
    if not needle:
        lines = content.splitlines()
        snippet = "\n".join(lines[: min(6, len(lines))])
        return 1 if lines else None, min(6, len(lines)) if lines else None, snippet

    lines = content.splitlines()
    for index, line in enumerate(lines, start=1):
        if needle.lower() in line.lower():
            start = max(1, index - 1)
            end = min(len(lines), index + 1)
            snippet = "\n".join(lines[start - 1 : end])
            return start, end, snippet
    return None, None, ""


def extract_evidence(
    files: Iterable[FileEntry],
    *,
    file_path: str,
    needle: str,
    source: str,
    extractor: str,
    fallback_snippet: str = "",
) -> EvidenceRecord:
    selected = next((file for file in files if file.name == file_path), None)
    if selected is None:
        return EvidenceRecord(
            source=source,
            file_path=file_path,
            line_start=None,
            line_end=None,
            snippet=fallback_snippet,
            extractor=extractor,
            relevance_score=0.3,
        )

    line_start, line_end, snippet = _find_snippet(selected.content, needle)
    return EvidenceRecord(
        source=source,
        file_path=file_path,
        line_start=line_start,
        line_end=line_end,
        snippet=snippet or fallback_snippet,
        extractor=extractor,
        relevance_score=0.95 if snippet else 0.45,
    )
