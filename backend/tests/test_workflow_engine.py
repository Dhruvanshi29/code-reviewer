import pytest


def test_pr_review_swarm_workflow_completes(client, sample_files):
    response = client.post(
        "/platform/workflows/start",
        json={
            "workflow_type": "pr_review_swarm",
            "repository_key": "repo-a",
            "files": [file.model_dump() for file in sample_files],
            "context": {},
            "async_run": False,
        },
    )
    assert response.status_code == 202
    payload = response.json()
    assert payload["workflow_type"] == "pr_review_swarm"
    assert payload["status"] == "completed"
    assert payload["execution_state"]["current_step_index"] == 3
    assert payload["result"]["findings"]


def test_auto_fix_workflow_requires_approval_then_completes(client, sample_files):
    response = client.post(
        "/platform/workflows/start",
        json={
            "workflow_type": "auto_fix_verifier",
            "repository_key": "repo-a",
            "files": [file.model_dump() for file in sample_files],
            "context": {"patch": "git apply fix.patch"},
            "async_run": False,
        },
    )
    workflow_id = response.json()["id"]
    pending = client.get(f"/platform/workflows/{workflow_id}?repository_key=repo-a")
    assert pending.json()["status"] == "waiting_approval"

    approved = client.post(
        f"/platform/workflows/{workflow_id}/approve?repository_key=repo-a",
        json={"approved": True, "approver": "tester", "comment": "looks safe"},
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "completed"
    assert approved.json()["result"]["verified"] is True
    assert approved.json()["result"]["checks"]


def test_auto_fix_workflow_flags_risky_patch(client, sample_files):
    response = client.post(
        "/platform/workflows/start",
        json={
            "workflow_type": "auto_fix_verifier",
            "repository_key": "repo-a",
            "files": [file.model_dump() for file in sample_files],
            "context": {
                "patch": "diff --git a/scripts/deploy.sh b/scripts/deploy.sh\n+rm -rf /\n",
            },
            "async_run": False,
        },
    )
    workflow_id = response.json()["id"]
    approved = client.post(
        f"/platform/workflows/{workflow_id}/approve?repository_key=repo-a",
        json={"approved": True, "approver": "tester", "comment": "review anyway"},
    )
    payload = approved.json()
    assert payload["status"] == "completed"
    assert payload["result"]["verified"] is False
    assert payload["result"]["blocked_reasons"]


def test_release_captain_requires_approval_and_can_be_rejected(client, sample_files):
    response = client.post(
        "/platform/workflows/start",
        json={
            "workflow_type": "release_captain",
            "repository_key": "repo-a",
            "files": [file.model_dump() for file in sample_files],
            "context": {},
            "async_run": False,
        },
    )
    workflow_id = response.json()["id"]
    pending = client.get(f"/platform/workflows/{workflow_id}?repository_key=repo-a")
    assert pending.json()["status"] == "waiting_approval"

    rejected = client.post(
        f"/platform/workflows/{workflow_id}/approve?repository_key=repo-a",
        json={"approved": False, "approver": "tester", "comment": "hold release"},
    )
    assert rejected.status_code == 200
    assert rejected.json()["status"] == "rejected"


def test_workflow_list_returns_recent_runs(client, sample_files):
    client.post(
        "/platform/workflows/start",
        json={
            "workflow_type": "pr_review_swarm",
            "repository_key": "repo-a",
            "files": [file.model_dump() for file in sample_files],
            "context": {},
            "async_run": False,
        },
    )
    listing = client.get("/platform/workflows", params={"repository_key": "repo-a"})
    assert listing.status_code == 200
    assert listing.json()["workflows"]
    # A listing with no key must not leak other visitors' runs.
    assert client.get("/platform/workflows").json()["workflows"] == []


def test_workflow_list_supports_filters(client, sample_files):
    rejected = client.post(
        "/platform/workflows/start",
        json={
            "workflow_type": "release_captain",
            "repository_key": "repo-filter",
            "files": [file.model_dump() for file in sample_files],
            "context": {},
            "async_run": False,
        },
    )
    workflow_id = rejected.json()["id"]
    client.post(
        f"/platform/workflows/{workflow_id}/approve?repository_key=repo-filter",
        json={"approved": False, "approver": "tester", "comment": "reject"},
    )

    listing = client.get("/platform/workflows", params={"workflow_type": "release_captain", "status": "rejected", "repository_key": "repo-filter"})
    payload = listing.json()["workflows"]
    assert listing.status_code == 200
    assert payload
    assert all(item["workflow_type"] == "release_captain" for item in payload)
    assert all(item["status"] == "rejected" for item in payload)


def test_workflow_resume_creates_new_run_from_rejected_workflow(client, sample_files):
    response = client.post(
        "/platform/workflows/start",
        json={
            "workflow_type": "release_captain",
            "repository_key": "repo-resume",
            "files": [file.model_dump() for file in sample_files],
            "context": {},
            "async_run": False,
        },
    )
    workflow_id = response.json()["id"]
    client.post(
        f"/platform/workflows/{workflow_id}/approve?repository_key=repo-resume",
        json={"approved": False, "approver": "tester", "comment": "reject"},
    )

    resumed = client.post(
        f"/platform/workflows/{workflow_id}/resume?repository_key=repo-resume",
        json={"approver": "tester", "comment": "resume run", "async_run": False},
    )
    payload = resumed.json()
    assert resumed.status_code == 202
    assert payload["id"] != workflow_id
    assert payload["context"]["rerun_from_workflow_id"] == workflow_id
    assert payload["context"]["rerun_action"] == "resume"


def test_workflow_retry_creates_new_run_from_rejected_workflow(client, sample_files):
    response = client.post(
        "/platform/workflows/start",
        json={
            "workflow_type": "auto_fix_verifier",
            "repository_key": "repo-retry",
            "files": [file.model_dump() for file in sample_files],
            "context": {"patch": "diff --git a/a b/a\n+safe"},
            "async_run": False,
        },
    )
    workflow_id = response.json()["id"]
    client.post(
        f"/platform/workflows/{workflow_id}/approve?repository_key=repo-retry",
        json={"approved": False, "approver": "tester", "comment": "reject"},
    )

    retried = client.post(
        f"/platform/workflows/{workflow_id}/retry?repository_key=repo-retry",
        json={"approver": "tester", "comment": "retry run", "async_run": False},
    )
    payload = retried.json()
    assert retried.status_code == 202
    assert payload["id"] != workflow_id
    assert payload["context"]["rerun_from_workflow_id"] == workflow_id
    assert payload["context"]["rerun_action"] == "retry"


def test_workflow_stream_returns_sse_payload(client, sample_files):
    response = client.post(
        "/platform/workflows/start",
        json={
            "workflow_type": "pr_review_swarm",
            "repository_key": "repo-stream",
            "files": [file.model_dump() for file in sample_files],
            "context": {},
            "async_run": False,
        },
    )
    workflow_id = response.json()["id"]
    stream_response = client.get(f"/platform/workflows/{workflow_id}/stream?repository_key=repo-stream")
    assert stream_response.status_code == 200
    assert '"workflow_type":"pr_review_swarm"' in stream_response.text
    assert "[DONE]" in stream_response.text


def test_workflow_response_hides_loaded_source(client, sample_files):
    start = client.post(
        "/platform/workflows/start",
        json={
            "workflow_type": "pr_review_swarm",
            "repository_key": "repo-secret",
            "files": [file.model_dump() for file in sample_files],
            "context": {},
            "async_run": False,
        },
    )
    payload = start.json()
    blob = __import__("json").dumps(payload)
    assert "files" not in payload["context"]
    assert "files" not in payload["execution_state"]["context"]
    assert not any(file.content[:40] in blob for file in sample_files if file.content)


@pytest.mark.parametrize("method,suffix", [("GET", ""), ("GET", "/stream"), ("POST", "/approve"), ("POST", "/retry"), ("POST", "/resume")])
def test_a_run_id_alone_does_not_open_the_run(client, sample_files, method, suffix):
    run = client.post("/platform/workflows/start", json={
        "workflow_type": "auto_fix_verifier", "repository_key": "owner",
        "files": [f.model_dump() for f in sample_files], "context": {"patch": "x"}, "async_run": False,
    }).json()
    url = f"/platform/workflows/{run['id']}{suffix}"
    body = {"json": {"approved": True}} if method == "POST" else {}
    assert client.request(method, url, params={"repository_key": "stranger"}, **body).status_code == 404
    assert client.request(method, url, **body).status_code == 422
    still = client.get(f"/platform/workflows/{run['id']}", params={"repository_key": "owner"})
    assert still.json()["status"] == "waiting_approval"
