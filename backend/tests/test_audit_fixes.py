"""Each test repeats a proof from the security audit and checks it no longer works."""
import os
import socket
import subprocess
import sys
import threading
import time
from pathlib import Path

import httpx
from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_base_ref_cannot_write_files(tmp_path):
    victim = tmp_path / "victim.txt"
    victim.write_text("keep me")
    for path in ("/platform/security/overview", "/platform/analysis/changes"):
        response = client.post(path, json={
            "repository_key": "audit-base-ref",
            "files": [{"name": "a.py", "content": "x = 1"}],
            "base_ref": f"--output={victim}",
        })
        assert response.status_code == 200
        assert victim.read_text() == "keep me"


def test_hostile_text_is_read_quickly():
    from models import FileEntry
    from services.knowledge_graph import build_repository_knowledge_graph
    from services.language_detector import detect_language
    from services.security_foundation import redact_sensitive_content
    from services.static_review import static_review

    size = 100_000
    started = time.monotonic()
    for piece in ("\n", " ", "a.", "-eyJaaaaaaaaaa", "postgres://a:", "import ", "import a\n", "def a(", "yaml.load("):
        for text in ((piece * size)[:size], "import " + (piece * size)[:size]):
            detect_language(text)
            redact_sensitive_content(text)
            static_review(text, "python")
            build_repository_knowledge_graph("k", None, [FileEntry(name="a.ts", content=text), FileEntry(name="b.py", content=text)])
    # Seconds here, but many minutes before the fix.
    assert time.monotonic() - started < 60


def test_patterns_still_find_real_things():
    from services.security_foundation import redact_sensitive_content
    from services.static_graph import build_static_graph
    from models import FileEntry

    text = redact_sensitive_content(
        "mail me: first.last+tag@example.co.uk\nurl = postgres://bob:hunter22@db.example.com/app\nredis://:hunter22@cache\n"
    ).content
    assert "example.co.uk" not in text and "hunter22" not in text
    graph = build_static_graph([
        FileEntry(name="pkg/a.py", content="if True:\n    from .b import x\n\timport pkg.c\n"),
        FileEntry(name="pkg/b.py", content="x = 1"), FileEntry(name="pkg/c.py", content=""),
    ])
    assert set(graph["imports"]["pkg/a.py"]) == {"pkg/b.py", "pkg/c.py"}


def test_open_streams_do_not_block_other_requests(tmp_path):
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    env = {**os.environ, "DATABASE_URL": f"sqlite:///{(tmp_path / 's.db').as_posix()}"}
    server = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "main:app", "--port", str(port), "--log-level", "error"],
        env=env, cwd=Path(__file__).resolve().parents[1],
    )
    base = f"http://127.0.0.1:{port}"
    done = threading.Event()
    try:
        for _ in range(120):
            try:
                httpx.get(f"{base}/health")
                break
            except httpx.TransportError:
                time.sleep(0.5)
        # Waits for a person's approval, so its stream never ends by itself.
        run = httpx.post(f"{base}/platform/workflows/start", timeout=30, json={
            "workflow_type": "auto_fix_verifier", "repository_key": "k", "async_run": False,
            "files": [{"name": "a.py", "content": "x"}], "context": {"patch": "x"},
        }).json()
        opened = threading.Semaphore(0)

        def hold():
            with httpx.stream("GET", f"{base}/platform/workflows/{run['id']}/stream", params={"repository_key": "k"}, timeout=60) as stream:
                for _ in stream.iter_lines():
                    opened.release()
                    done.wait(60)
                    return

        for _ in range(50):
            threading.Thread(target=hold, daemon=True).start()
        for _ in range(50):
            assert opened.acquire(timeout=30)
        assert httpx.get(f"{base}/platform/jobs/none", timeout=10).status_code == 404
    finally:
        done.set()
        server.kill()
        server.wait()


def test_oversized_requests_are_refused():
    big = [{"name": f"{i}.py", "content": "x" * 900_000} for i in range(3)]
    for path, body in (
        ("/platform/workflows/start", {"workflow_type": "pr_review_swarm", "files": big}),
        ("/platform/knowledge-graph/build", {"repository_key": "k", "files": big}),
        ("/platform/security/scan", {"repository_key": "k", "files": big}),
        ("/platform/workflows/start", {"workflow_type": "pr_review_swarm", "files": [], "context": {"junk": "x" * 300_000}}),
    ):
        response = client.post(path, json=body)
        assert response.status_code == 422, path
        assert "too large" in response.text and len(response.content) < 1_000
    assert client.post("/chat", content=b"x" * 5_000_000).status_code == 413
    # Sent in pieces, with no length given up front.
    assert client.post("/chat", content=(b"x" * 1_000_000 for _ in range(5))).status_code == 413


def test_fake_host_does_not_skip_sign_in(monkeypatch):
    monkeypatch.setattr("services.auth.AUTH_REQUIRED", True)
    for host in ("x/health?", "x/health#", "localhost/health?"):
        response = client.post("/detect-language", json={"code": "x"}, headers={"host": host})
        assert response.status_code == 401, host
