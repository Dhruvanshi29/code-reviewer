def run_refactoring_agent(files, intelligence, use_mock: bool):
    if use_mock:
        return [{
            "agent_name": "Refactoring Agent",
            "severity": "Low",
            "problem": "Duplicate code block in file Y and Z",
            "recommendation": "Extract duplicate code into a common utility function.",
            "suggested_fix": "def common_util():\n    pass"
        }]
    return []
