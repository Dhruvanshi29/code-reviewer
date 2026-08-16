from __future__ import annotations

import hashlib
import math
import re
from collections import Counter

from platform_schemas import (
    KnowledgeGraphResponse,
    SemanticSearchResponse,
    SemanticSearchResult,
)


TOKEN_RE = re.compile(r"[A-Za-z_][A-Za-z0-9_./-]*")
EMBEDDING_DIMENSION = 128


def _tokenize(text: str) -> list[str]:
    return [token.lower() for token in TOKEN_RE.findall(text)]


def _embed(text: str, dimension: int = EMBEDDING_DIMENSION) -> list[float]:
    vector = [0.0] * dimension
    token_counts = Counter(_tokenize(text))
    for token, count in token_counts.items():
        digest = hashlib.sha1(token.encode("utf-8")).digest()
        bucket = digest[0] % dimension
        sign = 1 if digest[1] % 2 == 0 else -1
        vector[bucket] += sign * float(count)
    magnitude = math.sqrt(sum(value * value for value in vector)) or 1.0
    return [value / magnitude for value in vector]


def _cosine_similarity(left: list[float], right: list[float]) -> float:
    return max(0.0, min(1.0, sum(l * r for l, r in zip(left, right))))


def build_semantic_index(graph: KnowledgeGraphResponse) -> dict:
    documents: list[dict] = []
    embeddings: list[list[float]] = []

    for node in graph.nodes:
        text_parts = [
            node.name,
            node.type,
            node.file_path,
            node.snippet,
            " ".join(f"{key}:{value}" for key, value in node.metadata.items()),
        ]
        text = " ".join(part for part in text_parts if part)
        documents.append(
            {
                "id": node.id,
                "node_id": node.id,
                "node_type": node.type,
                "name": node.name,
                "file_path": node.file_path,
                "line_start": node.line_start,
                "line_end": node.line_end,
                "snippet": node.snippet,
                "metadata": node.metadata,
                "text": text,
            }
        )
        embeddings.append(_embed(text))

    return {
        "dimension": EMBEDDING_DIMENSION,
        "documents": documents,
        "embeddings": embeddings,
    }


def search_semantic_index(
    *,
    repository_key: str,
    query: str,
    graph: KnowledgeGraphResponse,
    index_payload: dict,
    index_id: str,
    top_k: int,
) -> SemanticSearchResponse:
    query_embedding = _embed(query)
    query_tokens = set(_tokenize(query))
    scored: list[tuple[float, dict, dict]] = []

    for document, embedding in zip(index_payload.get("documents", []), index_payload.get("embeddings", [])):
        vector_score = _cosine_similarity(query_embedding, embedding)
        doc_tokens = set(_tokenize(document.get("text", "")))
        overlap = len(query_tokens & doc_tokens) / max(1, len(query_tokens))
        node_type_bonus = 0.05 if any(token in document.get("node_type", "") for token in query_tokens) else 0.0
        score = min(1.0, vector_score * 0.7 + overlap * 0.25 + node_type_bonus)
        if score <= 0:
            continue
        scored.append((score, document, document.get("metadata", {})))

    scored.sort(key=lambda item: item[0], reverse=True)
    node_lookup = {node.id: node for node in graph.nodes}
    results: list[SemanticSearchResult] = []
    for score, document, metadata in scored[:top_k]:
        node = node_lookup.get(document["node_id"])
        if node is None:
            continue
        reasoning_bits = [
            f"semantic score {score:.2f}",
            f"matched node type {node.type}",
            f"file {node.file_path}",
        ]
        tags: list[str] = [str(node.type)]
        if metadata.get("critical"):
            tags.append("critical")
        if metadata.get("riskier"):
            tags.append("riskier")
        results.append(
            SemanticSearchResult(
                id=f"search-{document['id']}",
                node_id=node.id,
                node_type=node.type,
                title=node.name,
                summary=f"Matched {node.type} in {node.file_path}",
                file_path=node.file_path,
                line_start=node.line_start,
                line_end=node.line_end,
                snippet=node.snippet,
                score=round(score, 3),
                reasoning=", ".join(reasoning_bits),
                tags=tags,
                evidence=node.evidence,
            )
        )

    return SemanticSearchResponse(
        repository_key=repository_key,
        query=query,
        graph_snapshot_id=graph.snapshot_id,
        index_id=index_id,
        results=results,
    )
