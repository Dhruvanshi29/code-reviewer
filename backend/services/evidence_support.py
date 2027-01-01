from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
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


@lru_cache(maxsize=4)
def _searchable(content: str) -> tuple[list[str], str]:
    # Kept between calls: one file is searched once for every symbol in it.
    lines = content.splitlines()
    return lines, "\n".join(line.lower() for line in lines)


def _find_snippet(content: str, needle: str) -> tuple[Optional[int], Optional[int], str]:
    lines, lowered = _searchable(content)
    if not needle:
        end = min(6, len(lines))
        return (1, end, "\n".join(lines[:end])) if lines else (None, None, "")

    position = lowered.find(needle.lower())
    if position < 0:
        return None, None, ""
    index = lowered.count("\n", 0, position) + 1
    start, end = max(1, index - 1), min(len(lines), index + 1)
    return start, end, "\n".join(lines[start - 1 : end])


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
