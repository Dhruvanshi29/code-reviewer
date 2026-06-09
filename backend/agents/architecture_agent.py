def run_architecture_agent(files, intelligence, use_mock: bool):
    if use_mock:
        return [{
            "agent_name": "Architecture Agent",
            "severity": "Medium",
            "problem": "Tight coupling between routing and business logic",
            "recommendation": "Extract logic into a separate service layer.",
            "suggested_fix": "class UserService:\n    def get_user(self):\n        ..."
        }]
    return []
