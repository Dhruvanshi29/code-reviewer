"""Import graph read directly from source files.

The dependency, impact and dead-code engines need to know which file uses which.
Deriving that here means they reason over the real repository even when the
caller sends no `traversal_data`.
"""
from __future__ import annotations

import ast
import posixpath
import re
from typing import Any, Dict, Iterable, List, Optional

_PY_IMPORT = re.compile(r"^[ \t]*import\s+([\w., ]+)", re.MULTILINE)
_PY_FROM = re.compile(r"^[ \t]*from\s+([\w.]*)\s+import\s+\(?([^\n)]+)", re.MULTILINE)
_JS_IMPORT = re.compile(r"""(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*)['"]([^'"\n]+)['"]""")
_JVM_IMPORT = re.compile(r"^[ \t]*import\s+(?:static\s+)?([\w.]+)", re.MULTILINE)

_JS_EXT = (".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx", ".vue", ".svelte")
_JS_SUFFIXES = ("",) + _JS_EXT + tuple(f"/index{ext}" for ext in _JS_EXT)


_ENDLESS_NAME = re.compile(r"(?:\.[\s\\]*\w+[\s\\]*){200}")


def parse_python(code: str) -> ast.Module:
    """`ast.parse`, refusing the one input it takes minutes over: `import a.a.a...`"""
    if _ENDLESS_NAME.search(code):
        raise ValueError("a dotted name is too long")
    return ast.parse(code)


def _norm(path: str) -> str:
    return posixpath.normpath(path.replace("\\", "/"))


def _find_suffix(target: str, names: List[str], source: str) -> Optional[str]:
    """Match `pkg/mod.py` against repository paths, preferring the nearest."""
    hits = [n for n in names if n != source and (n == target or n.endswith("/" + target))]
    root = source.split("/", 1)[0]
    return min(hits, key=lambda n: (n.split("/", 1)[0] != root, len(n)), default=None)


def _python(source: str, content: str, names: List[str]) -> Iterable[tuple[Optional[str], str]]:
    modules: List[str] = []
    for match in _PY_IMPORT.finditer(content):
        modules += [part.strip().split(" ")[0] for part in match.group(1).split(",") if part.strip()]
    for match in _PY_FROM.finditer(content):
        module, imported = match.groups()
        dots = len(module) - len(module.lstrip("."))
        base = module.lstrip(".").replace(".", "/")
        if dots:
            folder = posixpath.dirname(source)
            for _ in range(dots - 1):
                folder = posixpath.dirname(folder)
            base = _norm(posixpath.join(folder, base)) if folder or base else ""
        # `from pkg import mod` may name a module rather than a symbol.
        members = [m.strip().split(" ")[0] for m in imported.split(",") if m.strip()]
        found = {
            hit for m in members
            if (hit := _find_suffix(f"{base}/{m}.py".lstrip("/"), names, source))
        }
        if found:
            for hit in found:
                yield hit, hit
        elif base:
            modules.append(base.replace("/", "."))
    for module in dict.fromkeys(modules):
        path = module.replace(".", "/")
        yield (
            _find_suffix(f"{path}.py", names, source) or _find_suffix(f"{path}/__init__.py", names, source),
            module.split(".")[0],
        )


def _javascript(source: str, content: str, names: List[str]) -> Iterable[tuple[Optional[str], str]]:
    available = set(names)
    for spec in _JS_IMPORT.findall(content):
        if spec.startswith("."):
            base = _norm(posixpath.join(posixpath.dirname(source), spec))
            yield next((base + s for s in _JS_SUFFIXES if base + s in available), None), ""
        elif spec.startswith("@/"):
            yield next((h for s in _JS_SUFFIXES if (h := _find_suffix(spec[2:] + s, names, source))), None), ""
        else:
            parts = spec.split("/")
            yield None, "/".join(parts[:2]) if spec.startswith("@") else parts[0]


def _jvm(source: str, content: str, names: List[str]) -> Iterable[tuple[Optional[str], str]]:
    ext = posixpath.splitext(source)[1]
    for name in _JVM_IMPORT.findall(content):
        yield _find_suffix(name.replace(".", "/") + ext, names, source), ".".join(name.split(".")[:2])


def build_static_graph(files: Iterable[Any]) -> Dict[str, Any]:
    contents = {_norm(f.name): f.content for f in files}
    names = sorted(contents)
    imports: Dict[str, List[str]] = {}
    external: Dict[str, List[str]] = {}
    for source, content in contents.items():
        lower = source.lower()
        if lower.endswith((".py", ".pyw")):
            edges = _python(source, content, names)
        elif lower.endswith(_JS_EXT):
            edges = _javascript(source, content, names)
        elif lower.endswith((".java", ".kt")):
            edges = _jvm(source, content, names)
        else:
            continue
        inside, outside = set(), set()
        for hit, package in edges:
            if hit:
                inside.add(hit)
            elif package:
                outside.add(package)
        if inside:
            imports[source] = sorted(inside)
        if outside:
            external[source] = sorted(outside)
    return {
        "files": names,
        "folders": sorted({posixpath.dirname(n) for n in names if "/" in n}),
        "imports": imports,
        "relationships": imports,
        # What a file depends on: other repository files plus outside packages.
        "dependencies": {
            n: imports.get(n, []) + external.get(n, []) for n in names if n in imports or n in external
        },
    }


def dependents_of(target: str, imports: Dict[str, List[str]]) -> List[str]:
    """Files that reach `target` through imports, nearest first."""
    ordered: List[str] = []
    seen = {target}
    frontier = [target]
    while frontier:
        nearest = sorted(s for s, used in imports.items() if s not in seen and any(f in used for f in frontier))
        ordered += nearest
        seen.update(nearest)
        frontier = nearest
    return ordered
