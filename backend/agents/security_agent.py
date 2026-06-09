def run_security_agent(files, intelligence, use_mock: bool):
    if use_mock:
        return [{
            "agent_name": "Security Agent",
            "severity": "High",
            "problem": "Potential SQL injection vulnerability",
            "recommendation": "Use parameterized queries or an ORM.",
            "suggested_fix": "cursor.execute('SELECT * FROM users WHERE id = %s', (user_id,))"
        }]
    
    # Real LLM implementation would go here using LangChain/Groq
    return []
