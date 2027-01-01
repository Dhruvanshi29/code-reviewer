from __future__ import annotations

import re
from collections import Counter
from typing import Iterable, Optional

# Extension → canonical language name. Kept small on purpose — heuristics below
# handle the rest.
_EXTENSION_MAP: dict[str, str] = {
    "py": "Python",
    "pyw": "Python",
    "js": "JavaScript",
    "mjs": "JavaScript",
    "cjs": "JavaScript",
    "jsx": "JavaScript",
    "ts": "TypeScript",
    "tsx": "TypeScript",
    "java": "Java",
    "kt": "Kotlin",
    "kts": "Kotlin",
    "go": "Go",
    "rs": "Rust",
    "rb": "Ruby",
    "php": "PHP",
    "swift": "Swift",
    "cs": "C#",
    "cpp": "C++",
    "cc": "C++",
    "cxx": "C++",
    "hpp": "C++",
    "c": "C",
    "h": "C",
    "m": "Objective-C",
    "mm": "Objective-C++",
    "scala": "Scala",
    "sh": "Shell",
    "bash": "Shell",
    "zsh": "Shell",
    "ps1": "PowerShell",
    "sql": "SQL",
    "yaml": "YAML",
    "yml": "YAML",
    "toml": "TOML",
    "json": "JSON",
    "html": "HTML",
    "css": "CSS",
    "scss": "SCSS",
    "vue": "Vue",
    "svelte": "Svelte",
    "dart": "Dart",
    "lua": "Lua",
    "r": "R",
    "ex": "Elixir",
    "exs": "Elixir",
    "erl": "Erlang",
    "hs": "Haskell",
    "clj": "Clojure",
    "cljs": "Clojure",
}


# The start of a file is enough to tell its language, and keeps huge input cheap.
_SAMPLE_CHARS = 20_000

_SIGNATURES: list[tuple[re.Pattern[str], str, int]] = [
    (re.compile(r"^#!.*\bpython\b", re.MULTILINE), "Python", 5),
    (re.compile(r"^#!.*\b(bash|sh|zsh)\b", re.MULTILINE), "Shell", 5),
    (re.compile(r"^#!.*\bnode\b", re.MULTILINE), "JavaScript", 5),
    (re.compile(r"\bdef\s+\w+\s*\([^\n]{0,500}\)\s*(?:->\s*[^:\n]{1,200})?:", re.MULTILINE), "Python", 3),
    (re.compile(r"^[ \t]*import\s+\w[\w.]*\s*$", re.MULTILINE), "Python", 1),
    (re.compile(r"^[ \t]*from\s+\w[\w.]*\s+import\b", re.MULTILINE), "Python", 2),
    (re.compile(r"\bconsole\.log\b"), "JavaScript", 2),
    (re.compile(r"\brequire\s*\(\s*['\"][^'\"]+['\"]\s*\)"), "JavaScript", 2),
    (re.compile(r"^[ \t]*(?:const|let|var)\s+\w+\s*=", re.MULTILINE), "JavaScript", 2),
    (re.compile(r"\bfunction\s+\w+\s*\("), "JavaScript", 2),
    (re.compile(r"=>\s*\{"), "JavaScript", 1),
    (re.compile(r"\bexport\s+(?:default\s+)?(?:function|class|const|let|var)\b"), "JavaScript", 3),
    (re.compile(r":\s*(?:string|number|boolean|any|unknown|void)\b"), "TypeScript", 2),
    (re.compile(r"\binterface\s+\w+\s*\{"), "TypeScript", 3),
    (re.compile(r"\btype\s+\w+\s*=\s*"), "TypeScript", 2),
    (re.compile(r"^[ \t]*package\s+[a-z0-9.]+;", re.MULTILINE), "Java", 4),
    (re.compile(r"\bpublic\s+static\s+void\s+main\s*\("), "Java", 5),
    (re.compile(r"^[ \t]*package\s+\w+\s*$", re.MULTILINE), "Go", 3),
    (re.compile(r"\bfunc\s+\w+\s*\("), "Go", 2),
    (re.compile(r"\bfn\s+\w+\s*\("), "Rust", 3),
    (re.compile(r"\blet\s+mut\s+"), "Rust", 3),
    (re.compile(r"^[ \t]*use\s+[a-z0-9_:]+\s*;", re.MULTILINE), "Rust", 2),
    (re.compile(r"\bdef\s+\w+(?:(?!\bdef\b).){0,2000}?\bend\b", re.DOTALL), "Ruby", 3),
    (re.compile(r"<\?php\b"), "PHP", 5),
    (re.compile(r"\busing\s+System\b"), "C#", 4),
    (re.compile(r"^[ \t]*SELECT\b.*\bFROM\b", re.IGNORECASE | re.MULTILINE), "SQL", 3),
    (re.compile(r"^[ \t]*(CREATE|ALTER|DROP)\s+(TABLE|INDEX|VIEW)\b", re.IGNORECASE | re.MULTILINE), "SQL", 3),
    (re.compile(r"^[ \t]*<!DOCTYPE\s+html\b", re.IGNORECASE | re.MULTILINE), "HTML", 5),
]


def detect_language_from_content(code: str) -> Optional[str]:
    if not code or len(code) < 5:
        return None
    code = code[:_SAMPLE_CHARS]
    scores: Counter[str] = Counter()
    for pattern, lang, weight in _SIGNATURES:
        matches = len(pattern.findall(code))
        if matches:
            scores[lang] += matches * weight
    if not scores:
        return None
    return scores.most_common(1)[0][0]


def detect_language_from_filename(name: str) -> Optional[str]:
    lower = name.rsplit("/", 1)[-1].lower()
    if "." not in lower:
        return None
    ext = lower.rsplit(".", 1)[-1]
    return _EXTENSION_MAP.get(ext)


def detect_language(code: str, files: Optional[Iterable[object]] = None) -> str:
    """Best-effort language detection combining extension hints and content
    signatures. Returns "Unknown" when we have no signal at all."""
    if files:
        for f in files:
            name = getattr(f, "name", "") or ""
            hit = detect_language_from_filename(name)
            if hit:
                return hit
    content_hit = detect_language_from_content(code)
    return content_hit or "Unknown"
