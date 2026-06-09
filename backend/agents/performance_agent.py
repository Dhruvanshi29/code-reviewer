def run_performance_agent(files, intelligence, use_mock: bool):
    if use_mock:
        return [{
            "agent_name": "Performance Agent",
            "severity": "Medium",
            "problem": "N+1 Query issue in file X",
            "recommendation": "Eager load related entities.",
            "suggested_fix": "Session.query(User).options(joinedload(User.posts)).all()"
        }]
    return []
