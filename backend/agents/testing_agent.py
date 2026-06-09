def run_testing_agent(files, intelligence, use_mock: bool):
    if use_mock:
        return [{
            "agent_name": "Testing Agent",
            "severity": "Low",
            "problem": "Missing unit tests for authentication flow",
            "recommendation": "Add pytest assertions for token validation.",
            "suggested_fix": "def test_login_success():\n    assert login('user', 'pass').status == 200"
        }]
    return []
