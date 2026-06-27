from __future__ import annotations

import hashlib
import subprocess
from dataclasses import dataclass
from typing import Iterable, Optional

from models import FileEntry


@dataclass
class AnalysisDiff:
    file_hashes: dict[str, str]
    changed_files: list[str]
    unchanged_files: list[str]
    git_diff_files: list[str]
    snapshot_key: str


def compute_file_hashes(files: Iterable[FileEntry]) -> dict[str, str]:
    return {
        file.name: hashlib.sha256(file.content.encode("utf-8")).hexdigest()
        for file in files
    }


def get_git_diff_files(base_ref: Optional[str]) -> list[str]:
    if not base_ref:
        return []
    try:
        result = subprocess.run(
            ["git", "diff", "--name-only", base_ref],
            capture_output=True,
            text=True,
            check=False,
        )
        if result.returncode != 0:
            return []
        return [line.strip() for line in result.stdout.splitlines() if line.strip()]
    except OSError:
        return []


def build_analysis_diff(
    files: list[FileEntry],
    previous_hashes: Optional[dict[str, str]] = None,
    base_ref: Optional[str] = None,
) -> AnalysisDiff:
    file_hashes = compute_file_hashes(files)
    previous_hashes = previous_hashes or {}
    changed_files = [
        path for path, digest in file_hashes.items()
        if previous_hashes.get(path) != digest
    ]
    unchanged_files = [path for path in file_hashes if path not in changed_files]
    git_diff_files = get_git_diff_files(base_ref)
    snapshot_material = "|".join(f"{path}:{digest}" for path, digest in sorted(file_hashes.items()))
    snapshot_key = hashlib.sha256(snapshot_material.encode("utf-8")).hexdigest()
    return AnalysisDiff(
        file_hashes=file_hashes,
        changed_files=changed_files,
        unchanged_files=unchanged_files,
        git_diff_files=git_diff_files,
        snapshot_key=snapshot_key,
    )
