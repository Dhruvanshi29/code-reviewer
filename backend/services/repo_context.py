"""Compact view of a repository for LLM prompts."""
from __future__ import annotations

import json
from typing import Any, Iterable

from services.static_graph import build_static_graph


def repository_context(files: Iterable[Any], max_files: int = 25, max_chars: int = 1200) -> str:
    files = list(files)
    imports = build_static_graph(files)["imports"]
    names = "\n".join(f.name for f in files[:200])
    excerpts = "\n\n".join(f"--- {f.name} ---\n{f.content[:max_chars]}" for f in files[:max_files])
    return f"File list:\n{names}\n\nImports between files: {json.dumps(imports)}\n\nFile excerpts:\n{excerpts}"
