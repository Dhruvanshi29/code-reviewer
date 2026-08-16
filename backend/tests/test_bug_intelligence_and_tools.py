from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

SAMPLE_FILES = [
    {
        "name": "payment_service.py",
        "content": "import auth_service\n\ndef process_payment(user_id, amount):\n    return auth_service.verify_user(user_id)\n"
    },
    {
        "name": "auth_service.py",
        "content": "def verify_user(user_id):\n    return True\n"
    }
]


def test_repo_traverse_endpoint():
    response = client.post("/repo/traverse", json={"files": SAMPLE_FILES})
    assert response.status_code == 200
    data = response.json()
    assert "repository_structure" in data
    assert "files" in data


def test_repo_scan_endpoint():
    response = client.post("/repo/scan", json={"files": SAMPLE_FILES})
    assert response.status_code == 200
    data = response.json()
    assert "repository_structure" in data
    assert "module_analysis" in data
    assert data["module_analysis"]["total_modules"] > 0


def test_bug_intelligence_endpoint():
    response = client.post("/repo/bug-intelligence", json={"files": SAMPLE_FILES})
    assert response.status_code == 200
    data = response.json()
    assert "repository_analysis" in data
    assert "file_risks" in data
    assert "health_scores" in data
    assert "recommendations" in data


def test_failure_propagation_endpoint():
    response = client.post(
        "/repo/failure-propagation",
        json={"files": SAMPLE_FILES, "traversal_data": {}}
    )
    assert response.status_code == 200
    data = response.json()
    assert "failure_chains" in data
    assert "critical_paths" in data
    assert "recommendations" in data


def test_cross_file_bugs_endpoint():
    response = client.post(
        "/repo/cross-file-bugs",
        json={"files": SAMPLE_FILES, "traversal_data": {}}
    )
    assert response.status_code == 200
    data = response.json()
    assert "findings" in data
    assert "summary" in data


def test_trend_analysis_endpoint():
    sample_history = [
        {
            "scan_id": "scan-1",
            "date": "2026-01-01",
            "risk_score": 75,
            "health_score": 6.5,
            "critical_issues": 3,
            "high_issues": 8,
            "medium_issues": 12,
            "low_issues": 15
        }
    ]
    response = client.post("/repo/trend-analysis", json={"scan_history": sample_history})
    assert response.status_code == 200
    data = response.json()
    assert "trend_summary" in data
    assert "health_trends" in data
    assert "risk_distribution" in data


def test_team_aggregation_endpoint():
    team_mapping = {"payment_service.py": "Payment Team", "auth_service.py": "Auth Team"}
    response = client.post(
        "/repo/team-aggregation",
        json={"files": SAMPLE_FILES, "team_mapping": team_mapping}
    )
    assert response.status_code == 200
    data = response.json()
    assert "teams" in data
    assert "summary" in data


def test_auto_remediation_endpoint():
    sample_issues = [
        {
            "issue_id": "ISSUE-1",
            "file": "payment_service.py",
            "issue_type": "SQL Injection",
            "severity": "Critical",
            "description": "Unsanitized query input"
        }
    ]
    response = client.post(
        "/repo/auto-remediation",
        json={"files": SAMPLE_FILES, "issues": sample_issues}
    )
    assert response.status_code == 200
    data = response.json()
    assert "fixes" in data
    assert "summary" in data
