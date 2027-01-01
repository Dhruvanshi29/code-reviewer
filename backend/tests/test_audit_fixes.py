"""Each test repeats a proof from the security audit and checks it no longer works."""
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
