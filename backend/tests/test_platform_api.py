def test_security_overview_api_returns_findings(client, sample_files):
    response = client.post(
        "/platform/security/overview",
        json={
            "repository_key": "repo-a",
            "files": [file.model_dump() for file in sample_files],
            "policies": [],
        },
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["overview"]["total_findings"] >= 1
    assert payload["findings"][0]["evidence"]


def test_security_scan_async_returns_job(client, sample_files):
    response = client.post(
        "/platform/security/scan",
        json={
            "repository_key": "repo-a",
            "files": [file.model_dump() for file in sample_files],
            "policies": [],
            "async_run": True,
        },
    )
    assert response.status_code == 202
    payload = response.json()
    assert payload["job_type"] == "security_scan"
    assert payload["status"] in {"queued", "running", "completed"}


def test_analysis_submit_and_job_poll(client, sample_files):
    response = client.post(
        "/platform/analysis/submit",
        json={
            "repository_key": "repo-a",
            "files": [file.model_dump() for file in sample_files],
            "analysis_type": "security_scan",
        },
    )
    assert response.status_code == 202
    job_id = response.json()["id"]
    status_response = client.get(f"/platform/jobs/{job_id}")
    assert status_response.status_code == 200
    assert status_response.json()["job_type"] == "analysis"
