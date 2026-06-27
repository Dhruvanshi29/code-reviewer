from models import FileEntry
from services.knowledge_graph import build_repository_knowledge_graph
from services.semantic_repo_search import build_semantic_index, search_semantic_index


def graph_files():
    return [
        FileEntry(
            name="CODEOWNERS",
            content="backend/* @backend-team\nfrontend/* @frontend-team\n",
        ),
        FileEntry(
            name="backend/main.py",
            content="""
from fastapi import FastAPI
from backend.services.user_service import UserService

app = FastAPI()

@app.post("/login")
def login_user():
    return {"status": "ok"}
""".strip(),
        ),
        FileEntry(
            name="backend/services/user_service.py",
            content="""
class UserService:
    def create_user(self, name: str) -> dict:
        return {"name": name}
""".strip(),
        ),
        FileEntry(
            name="backend/tests/test_user_service.py",
            content="""
from backend.services.user_service import UserService

def test_create_user():
    service = UserService()
    assert service.create_user("Asha")["name"] == "Asha"
""".strip(),
        ),
        FileEntry(
            name="backend/requirements.txt",
            content="fastapi==0.115.12\npytest==8.4.2\n",
        ),
        FileEntry(
            name="frontend/src/App.tsx",
            content="import React from 'react'\nexport function App() { return <div>Hello</div> }\n",
        ),
    ]


def test_build_knowledge_graph_extracts_symbols_and_edges():
    graph = build_repository_knowledge_graph("repo-graph", None, graph_files())
    node_types = {node.type for node in graph.nodes}
    edge_types = {edge.type for edge in graph.edges}

    assert {"file", "function", "class", "api", "test", "owner", "dependency"} <= node_types
    assert {"contains", "owns", "exposes_api", "tests"} <= edge_types
    assert any(node.name == "POST /login" and node.file_path == "backend/main.py" for node in graph.nodes)
    assert any(node.name == "@backend-team" for node in graph.nodes)


def test_semantic_search_returns_evidence_backed_results():
    graph = build_repository_knowledge_graph("repo-search", None, graph_files())
    index_payload = build_semantic_index(graph)
    response = search_semantic_index(
        repository_key="repo-search",
        query="Where is the login endpoint implemented?",
        graph=graph,
        index_payload=index_payload,
        index_id="index-1",
        top_k=5,
    )

    assert response.results
    top = response.results[0]
    assert top.file_path == "backend/main.py"
    assert top.evidence
    assert "login" in top.snippet.lower() or "login" in top.title.lower()


def test_knowledge_graph_and_search_api(client):
    files = graph_files()
    build_response = client.post(
        "/platform/knowledge-graph/build",
        json={
            "repository_key": "repo-api",
            "files": [file.model_dump() for file in files],
        },
    )
    assert build_response.status_code == 200
    graph_payload = build_response.json()
    assert graph_payload["nodes"]
    assert graph_payload["edges"]

    search_response = client.post(
        "/platform/repo-search",
        json={
            "repository_key": "repo-api",
            "query": "Which test covers create user?",
            "files": [file.model_dump() for file in files],
            "top_k": 5,
        },
    )
    assert search_response.status_code == 200
    assert search_response.json()["results"]
