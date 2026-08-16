from __future__ import annotations

import ast
import fnmatch
import json
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import PurePosixPath
from typing import Any
from uuid import NAMESPACE_URL, uuid5

from models import FileEntry
from platform_schemas import (
    KnowledgeGraphEdge,
    KnowledgeGraphNode,
    KnowledgeGraphResponse,
    KnowledgeGraphSummary,
    NodeType,
)
from services.dependency_mapper import DependencyMapper
from services.evidence_support import extract_evidence
from services.onboarding_assistant import OnboardingAssistantEngine
from services.repository_memory import RepositoryMemoryEngine
from services.repository_traversal import RepositoryTraversal


PYTHON_API_DECORATORS = {"get", "post", "put", "delete", "patch"}
SCRIPT_IMPORT_RE = re.compile(
    r"""import\s+(?:type\s+)?(?:[\w*\s{},]+)\s+from\s+['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\)"""
)
SCRIPT_FUNCTION_RE = re.compile(r"^\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_][A-Za-z0-9_]*)", re.MULTILINE)
SCRIPT_CONST_FUNCTION_RE = re.compile(r"^\s*(?:export\s+)?const\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(?:async\s*)?\(", re.MULTILINE)
SCRIPT_CLASS_RE = re.compile(r"^\s*(?:export\s+)?class\s+([A-Za-z_][A-Za-z0-9_]*)", re.MULTILINE)
SCRIPT_TEST_RE = re.compile(r"^\s*(?:it|test)\(\s*['\"]([^'\"]+)['\"]", re.MULTILINE)
HTTP_LITERAL_RE = re.compile(r"""['"](/[^'"]*)['"]""")


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _normalize_path(path: str) -> str:
    return path.replace("\\", "/")


def _make_id(*parts: str) -> str:
    return str(uuid5(NAMESPACE_URL, "::".join(parts)))


def _snippet_for_line(content: str, line_number: int | None) -> str:
    if line_number is None:
        return "\n".join(content.splitlines()[:6])
    lines = content.splitlines()
    start = max(1, line_number - 1)
    end = min(len(lines), line_number + 1)
    return "\n".join(lines[start - 1 : end])


def _top_level_owner_patterns(files: list[FileEntry]) -> list[tuple[str, list[str]]]:
    codeowners = next((file for file in files if PurePosixPath(_normalize_path(file.name)).name.upper() == "CODEOWNERS"), None)
    if codeowners is None:
        return []

    patterns: list[tuple[str, list[str]]] = []
    for raw_line in codeowners.content.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        parts = line.split()
        if len(parts) < 2:
            continue
        pattern = parts[0].lstrip("/")
        owners = [owner for owner in parts[1:] if owner.startswith("@")]
        if owners:
            patterns.append((pattern, owners))
    return patterns


def _owners_for_file(path: str, owner_patterns: list[tuple[str, list[str]]]) -> list[str]:
    matches: list[str] = []
    for pattern, owners in owner_patterns:
        if fnmatch.fnmatch(path, pattern) or fnmatch.fnmatch(f"/{path}", f"/{pattern}"):
            matches.extend(owners)
    return sorted(set(matches))


def _candidate_module_names(path: str) -> set[str]:
    normalized = _normalize_path(path)
    stem = normalized.rsplit(".", 1)[0]
    parts = stem.split("/")
    candidates = {stem.replace("/", "."), parts[-1]}
    if len(parts) >= 2:
        candidates.add(".".join(parts[-2:]))
    return {candidate for candidate in candidates if candidate}


def _resolve_python_import(import_name: str, current_path: str, module_lookup: dict[str, str]) -> str | None:
    normalized = import_name.lstrip(".")
    if normalized in module_lookup:
        return module_lookup[normalized]
    tail = normalized.split(".")[-1]
    return module_lookup.get(tail)


def _resolve_script_import(import_name: str, current_path: str, path_lookup: dict[str, str]) -> str | None:
    current_dir = str(PurePosixPath(current_path).parent)
    if import_name.startswith("."):
        candidate = str(PurePosixPath(current_dir, import_name))
        for suffix in ("", ".ts", ".tsx", ".js", ".jsx", ".py"):
            normalized = candidate + suffix
            if normalized in path_lookup:
                return path_lookup[normalized]
            index_candidate = f"{candidate}/index{suffix}"
            if index_candidate in path_lookup:
                return path_lookup[index_candidate]
    return None


def _external_dependency_names(files: list[FileEntry]) -> dict[str, list[str]]:
    dependencies: dict[str, list[str]] = {}
    for file in files:
        normalized = _normalize_path(file.name).lower()
        if normalized.endswith("requirements.txt"):
            packages = [line.split("==")[0].strip() for line in file.content.splitlines() if line.strip() and not line.startswith("#")]
            dependencies[file.name] = packages
        elif normalized.endswith("package.json"):
            try:
                payload = json.loads(file.content)
            except json.JSONDecodeError:
                continue
            packages = list(payload.get("dependencies", {}).keys()) + list(payload.get("devDependencies", {}).keys())
            dependencies[file.name] = packages
    return dependencies


def _extract_python_symbols(file: FileEntry) -> dict[str, Any]:
    imports: list[str] = []
    functions: list[dict[str, Any]] = []
    classes: list[dict[str, Any]] = []
    apis: list[dict[str, Any]] = []

    try:
        tree = ast.parse(file.content)
        _attach_ast_parents(tree)
    except SyntaxError:
        return {"imports": imports, "functions": functions, "classes": classes, "apis": apis}

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            imports.extend(alias.name for alias in node.names)
        elif isinstance(node, ast.ImportFrom):
            if node.module:
                imports.append(("." * node.level) + node.module)
        elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and isinstance(getattr(node, "parent", None), ast.Module):
            function_record = {"name": node.name, "line": node.lineno, "kind": "test" if node.name.startswith("test_") else "function"}
            functions.append(function_record)
            for decorator in node.decorator_list:
                if isinstance(decorator, ast.Call) and isinstance(decorator.func, ast.Attribute) and decorator.func.attr in PYTHON_API_DECORATORS:
                    route_path = ""
                    if decorator.args and isinstance(decorator.args[0], ast.Constant) and isinstance(decorator.args[0].value, str):
                        route_path = decorator.args[0].value
                    apis.append(
                        {
                            "name": f"{decorator.func.attr.upper()} {route_path or node.name}",
                            "line": node.lineno,
                            "function_name": node.name,
                            "path": route_path or node.name,
                        }
                    )
        elif isinstance(node, ast.ClassDef) and isinstance(getattr(node, "parent", None), ast.Module):
            classes.append({"name": node.name, "line": node.lineno})

    return {"imports": imports, "functions": functions, "classes": classes, "apis": apis}


def _attach_ast_parents(tree: ast.AST) -> None:
    for parent in ast.walk(tree):
        for child in ast.iter_child_nodes(parent):
            child.parent = parent  # type: ignore[attr-defined]


def _extract_script_symbols(file: FileEntry) -> dict[str, Any]:
    imports = [match[0] or match[1] for match in SCRIPT_IMPORT_RE.findall(file.content)]
    functions = [{"name": name, "line": file.content[: match.start()].count("\n") + 1, "kind": "function"} for match in SCRIPT_FUNCTION_RE.finditer(file.content) for name in [match.group(1)]]
    functions.extend(
        {"name": name, "line": file.content[: match.start()].count("\n") + 1, "kind": "function"}
        for match in SCRIPT_CONST_FUNCTION_RE.finditer(file.content)
        for name in [match.group(1)]
    )
    classes = [{"name": match.group(1), "line": file.content[: match.start()].count("\n") + 1} for match in SCRIPT_CLASS_RE.finditer(file.content)]
    tests = [{"name": match.group(1), "line": file.content[: match.start()].count("\n") + 1, "kind": "test"} for match in SCRIPT_TEST_RE.finditer(file.content)]
    apis: list[dict[str, Any]] = []
    for match in re.finditer(r"\b(?:get|post|put|delete|patch)\s*\(\s*['\"](/[^'\"]*)['\"]", file.content, re.IGNORECASE):
        method = re.search(r"(get|post|put|delete|patch)", match.group(0), re.IGNORECASE)
        if not method:
            continue
        apis.append(
            {
                "name": f"{method.group(1).upper()} {HTTP_LITERAL_RE.search(match.group(0)).group(1)}",  # type: ignore[union-attr]
                "line": file.content[: match.start()].count("\n") + 1,
                "function_name": "",
                "path": HTTP_LITERAL_RE.search(match.group(0)).group(1),  # type: ignore[union-attr]
            }
        )
    return {"imports": imports, "functions": functions + tests, "classes": classes, "apis": apis}


def build_repository_knowledge_graph(repository_key: str, repository_url: str | None, files: list[FileEntry]) -> KnowledgeGraphResponse:
    normalized_files = [FileEntry(name=_normalize_path(file.name), content=file.content) for file in files]
    path_lookup = {file.name: file.name for file in normalized_files}
    module_lookup = {
        candidate: file.name
        for file in normalized_files
        for candidate in _candidate_module_names(file.name)
    }
    owner_patterns = _top_level_owner_patterns(normalized_files)
    dependency_manifests = _external_dependency_names(normalized_files)

    traversal_data = RepositoryTraversal.traverse_repository(normalized_files)
    dependency_maps = DependencyMapper.generate_dependency_maps(normalized_files, traversal_data)
    onboarding = OnboardingAssistantEngine.generate_onboarding_plan(normalized_files)
    memory = RepositoryMemoryEngine.analyze_memory(repository_url or repository_key, normalized_files)

    critical_files = set(_normalize_path(path) for path in onboarding.get("critical_files", []))
    riskier_files = set(_normalize_path(path) for path in memory.get("files_riskier", []))
    important_apis = set(onboarding.get("important_apis", []))

    nodes: dict[str, KnowledgeGraphNode] = {}
    edges: list[KnowledgeGraphEdge] = []
    dependency_nodes_by_name: dict[str, str] = {}
    owner_nodes_by_name: dict[str, str] = {}

    def add_node(node: KnowledgeGraphNode) -> None:
        nodes.setdefault(node.id, node)

    def add_edge(edge: KnowledgeGraphEdge) -> None:
        edges.append(edge)

    for file in normalized_files:
        file_node_id = _make_id("file", repository_key, file.name)
        file_evidence = extract_evidence(
            normalized_files,
            file_path=file.name,
            needle="",
            source="knowledge_graph",
            extractor="knowledge_graph_builder",
            fallback_snippet="\n".join(file.content.splitlines()[:6]),
        )
        add_node(
            KnowledgeGraphNode(
                id=file_node_id,
                type="file",
                name=PurePosixPath(file.name).name,
                file_path=file.name,
                line_start=file_evidence.line_start,
                line_end=file_evidence.line_end,
                snippet=file_evidence.snippet,
                metadata={
                    "language": PurePosixPath(file.name).suffix.lstrip("."),
                    "critical": file.name in critical_files,
                    "riskier": file.name in riskier_files,
                },
                evidence=[file_evidence],
            )
        )

        owners = _owners_for_file(file.name, owner_patterns)
        for owner in owners:
            owner_node_id = owner_nodes_by_name.setdefault(owner, _make_id("owner", repository_key, owner))
            if owner_node_id not in nodes:
                add_node(
                    KnowledgeGraphNode(
                        id=owner_node_id,
                        type="owner",
                        name=owner,
                        file_path=file.name,
                        snippet=owner,
                        metadata={"owner": owner},
                        evidence=[file_evidence],
                    )
                )
            add_edge(
                KnowledgeGraphEdge(
                    source_id=owner_node_id,
                    target_id=file_node_id,
                    type="owns",
                    confidence_score=0.95,
                    reasoning="CODEOWNERS pattern matched this file path.",
                    evidence=[file_evidence],
                )
            )

        suffix = PurePosixPath(file.name).suffix.lower()
        if suffix == ".py":
            symbol_data = _extract_python_symbols(file)
        elif suffix in {".ts", ".tsx", ".js", ".jsx"}:
            symbol_data = _extract_script_symbols(file)
        else:
            symbol_data = {"imports": [], "functions": [], "classes": [], "apis": []}

        internal_import_targets: set[str] = set()
        for import_name in symbol_data["imports"]:
            resolved = _resolve_python_import(import_name, file.name, module_lookup) if suffix == ".py" else _resolve_script_import(import_name, file.name, path_lookup)
            import_evidence = extract_evidence(
                normalized_files,
                file_path=file.name,
                needle=import_name.split(".")[-1] if import_name else "",
                source="knowledge_graph",
                extractor="import_parser",
            )
            if resolved and resolved in path_lookup:
                internal_import_targets.add(resolved)
                add_edge(
                    KnowledgeGraphEdge(
                        source_id=file_node_id,
                        target_id=_make_id("file", repository_key, resolved),
                        type="imports",
                        confidence_score=0.88,
                        reasoning="Static import resolution matched an internal repository file.",
                        evidence=[import_evidence],
                    )
                )
            else:
                dependency_name = import_name.lstrip(".").split(".")[0]
                if not dependency_name:
                    continue
                dependency_node_id = dependency_nodes_by_name.setdefault(dependency_name, _make_id("dependency", repository_key, dependency_name))
                if dependency_node_id not in nodes:
                    add_node(
                        KnowledgeGraphNode(
                            id=dependency_node_id,
                            type="dependency",
                            name=dependency_name,
                            file_path=file.name,
                            snippet=dependency_name,
                            metadata={"dependency": dependency_name},
                            evidence=[import_evidence],
                        )
                    )
                add_edge(
                    KnowledgeGraphEdge(
                        source_id=file_node_id,
                        target_id=dependency_node_id,
                        type="depends_on",
                        confidence_score=0.8,
                        reasoning="Static import could not be resolved to a repository file and was treated as an external dependency.",
                        evidence=[import_evidence],
                    )
                )

        for dependency_name in dependency_manifests.get(file.name, []):
            dependency_node_id = dependency_nodes_by_name.setdefault(dependency_name, _make_id("dependency", repository_key, dependency_name))
            if dependency_node_id not in nodes:
                dependency_evidence = extract_evidence(
                    normalized_files,
                    file_path=file.name,
                    needle=dependency_name,
                    source="knowledge_graph",
                    extractor="manifest_parser",
                )
                add_node(
                    KnowledgeGraphNode(
                        id=dependency_node_id,
                        type="dependency",
                        name=dependency_name,
                        file_path=file.name,
                        snippet=dependency_name,
                        metadata={"dependency": dependency_name},
                        evidence=[dependency_evidence],
                    )
                )
            add_edge(
                KnowledgeGraphEdge(
                    source_id=file_node_id,
                    target_id=dependency_node_id,
                    type="declares_dependency",
                    confidence_score=0.92,
                    reasoning="Dependency was declared in a repository manifest file.",
                    evidence=nodes[dependency_node_id].evidence,
                )
            )

        for function in symbol_data["functions"]:
            function_type: NodeType = "test" if function.get("kind") == "test" or "test" in PurePosixPath(file.name).parts else "function"
            function_node_id = _make_id(function_type, repository_key, file.name, function["name"], str(function["line"]))
            function_evidence = extract_evidence(
                normalized_files,
                file_path=file.name,
                needle=function["name"],
                source="knowledge_graph",
                extractor="symbol_parser",
                fallback_snippet=_snippet_for_line(file.content, function["line"]),
            )
            add_node(
                KnowledgeGraphNode(
                    id=function_node_id,
                    type=function_type,
                    name=function["name"],
                    file_path=file.name,
                    line_start=function_evidence.line_start or function["line"],
                    line_end=function_evidence.line_end,
                    snippet=function_evidence.snippet,
                    metadata={"kind": function_type},
                    evidence=[function_evidence],
                )
            )
            add_edge(
                KnowledgeGraphEdge(
                    source_id=file_node_id,
                    target_id=function_node_id,
                    type="contains",
                    confidence_score=0.98,
                    reasoning="Function symbol was extracted directly from the file.",
                    evidence=[function_evidence],
                )
            )
            if function_type == "test":
                for target_path in internal_import_targets:
                    target_file_node_id = _make_id("file", repository_key, target_path)
                    add_edge(
                        KnowledgeGraphEdge(
                            source_id=function_node_id,
                            target_id=target_file_node_id,
                            type="tests",
                            confidence_score=0.74,
                            reasoning="Test symbol imports this internal file and is likely exercising it.",
                            evidence=[function_evidence],
                        )
                    )

        for class_symbol in symbol_data["classes"]:
            class_evidence = extract_evidence(
                normalized_files,
                file_path=file.name,
                needle=class_symbol["name"],
                source="knowledge_graph",
                extractor="symbol_parser",
                fallback_snippet=_snippet_for_line(file.content, class_symbol["line"]),
            )
            class_node_id = _make_id("class", repository_key, file.name, class_symbol["name"], str(class_symbol["line"]))
            add_node(
                KnowledgeGraphNode(
                    id=class_node_id,
                    type="class",
                    name=class_symbol["name"],
                    file_path=file.name,
                    line_start=class_evidence.line_start or class_symbol["line"],
                    line_end=class_evidence.line_end,
                    snippet=class_evidence.snippet,
                    metadata={"kind": "class"},
                    evidence=[class_evidence],
                )
            )
            add_edge(
                KnowledgeGraphEdge(
                    source_id=file_node_id,
                    target_id=class_node_id,
                    type="contains",
                    confidence_score=0.98,
                    reasoning="Class symbol was extracted directly from the file.",
                    evidence=[class_evidence],
                )
            )

        for api in symbol_data["apis"]:
            api_name = api["name"]
            api_evidence = extract_evidence(
                normalized_files,
                file_path=file.name,
                needle=api.get("path", "") or api_name,
                source="knowledge_graph",
                extractor="api_parser",
                fallback_snippet=_snippet_for_line(file.content, api["line"]),
            )
            api_node_id = _make_id("api", repository_key, file.name, api_name, str(api["line"]))
            add_node(
                KnowledgeGraphNode(
                    id=api_node_id,
                    type="api",
                    name=api_name,
                    file_path=file.name,
                    line_start=api_evidence.line_start or api["line"],
                    line_end=api_evidence.line_end,
                    snippet=api_evidence.snippet,
                    metadata={"route_path": api.get("path", ""), "critical": api_name in important_apis},
                    evidence=[api_evidence],
                )
            )
            add_edge(
                KnowledgeGraphEdge(
                    source_id=file_node_id,
                    target_id=api_node_id,
                    type="exposes_api",
                    confidence_score=0.96,
                    reasoning="HTTP route decorator or handler pattern matched this API endpoint.",
                    evidence=[api_evidence],
                )
            )

    for source_file, targets in traversal_data.get("imports", {}).items():
        normalized_source = _normalize_path(source_file)
        source_id = _make_id("file", repository_key, normalized_source)
        if source_id not in nodes:
            continue
        for target in targets:
            resolved_target = _resolve_python_import(target, normalized_source, module_lookup) or _resolve_script_import(target, normalized_source, path_lookup)
            if not resolved_target:
                continue
            traversal_evidence = extract_evidence(
                normalized_files,
                file_path=normalized_source,
                needle=target.split(".")[-1],
                source="knowledge_graph",
                extractor="repository_traversal",
            )
            add_edge(
                KnowledgeGraphEdge(
                    source_id=source_id,
                    target_id=_make_id("file", repository_key, resolved_target),
                    type="traversal_import",
                    confidence_score=0.7,
                    reasoning="Repository traversal service also reported this import relationship.",
                    evidence=[traversal_evidence],
                )
            )

    for source_file, external_dependencies in dependency_maps.get("file_dependencies", {}).items():
        normalized_source = _normalize_path(source_file)
        source_id = _make_id("file", repository_key, normalized_source)
        if source_id not in nodes:
            continue
        for dependency_name in external_dependencies:
            target_id = dependency_nodes_by_name.setdefault(dependency_name, _make_id("dependency", repository_key, dependency_name))
            if target_id not in nodes:
                file_evidence = nodes[source_id].evidence
                add_node(
                    KnowledgeGraphNode(
                        id=target_id,
                        type="dependency",
                        name=dependency_name,
                        file_path=normalized_source,
                        snippet=dependency_name,
                        metadata={"dependency": dependency_name},
                        evidence=file_evidence,
                    )
                )
            add_edge(
                KnowledgeGraphEdge(
                    source_id=source_id,
                    target_id=target_id,
                    type="mapped_dependency",
                    confidence_score=0.66,
                    reasoning="Dependency mapper service reported this file-level dependency.",
                    evidence=nodes[source_id].evidence,
                )
            )

    node_counts = Counter(node.type for node in nodes.values())
    edge_counts = Counter(edge.type for edge in edges)
    snapshot_id = _make_id("graph_snapshot", repository_key, str(_now().timestamp()))
    return KnowledgeGraphResponse(
        snapshot_id=snapshot_id,
        repository_key=repository_key,
        nodes=list(nodes.values()),
        edges=edges,
        summary=KnowledgeGraphSummary(
            node_counts={str(k): v for k, v in node_counts.items()},
            edge_counts={str(k): v for k, v in edge_counts.items()},
            critical_files=sorted(critical_files),
            important_apis=sorted(important_apis),
            files_riskier=sorted(riskier_files),
        ),
        generated_at=_now(),
    )
