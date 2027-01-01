import json
from typing import List, Dict, Any

from models import FileEntry, AutoRemediationResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format



class AutoRemediationEngine:
    @staticmethod
    def suggest_fixes(files: List[FileEntry], issues: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Suggest automated fixes for identified issues.
        """
        if USE_MOCK:
            return {
                "fixes": [
                    {
                        "issue_id": "ISSUE-001",
                        "file": "payment_service.py",
                        "issue_type": "SQL Injection",
                        "current_code": "cursor.execute(f'SELECT * FROM users WHERE email = {email}')",
                        "suggested_fix": "cursor.execute('SELECT * FROM users WHERE email = %s', (email,))",
                        "fix_type": "parameterized_query",
                        "confidence": 95,
                        "estimated_effort": "2 hours",
                        "risk_reduction": "Critical -> High"
                    },
                    {
                        "issue_id": "ISSUE-002",
                        "file": "auth_controller.py",
                        "issue_type": "Missing Rate Limiting",
                        "current_code": "def login(request): ...",
                        "suggested_fix": "from fastapi_limiter import FastAPILimiter\n@limiter.limit('10/minute')\ndef login(request): ...",
                        "fix_type": "middleware_addition",
                        "confidence": 88,
                        "estimated_effort": "4 hours",
                        "risk_reduction": "High -> Medium"
                    },
                    {
                        "issue_id": "ISSUE-003",
                        "file": "database.py",
                        "issue_type": "Missing Indexes",
                        "current_code": "CREATE TABLE users (id SERIAL, email VARCHAR)",
                        "suggested_fix": "CREATE TABLE users (id SERIAL, email VARCHAR); CREATE INDEX idx_users_email ON users(email);",
                        "fix_type": "database_migration",
                        "confidence": 92,
                        "estimated_effort": "1 hour",
                        "risk_reduction": "Medium -> Low"
                    }
                ],
                "summary": {
                    "total_fixes": 3,
                    "critical_fixes": 1,
                    "high_fixes": 1,
                    "medium_fixes": 1,
                    "total_effort": "7 hours",
                    "estimated_risk_reduction": "25 points",
                    "auto_fixable": True
                }
            }

        files_context = "\n\n".join([
            f"File: {f.name}\n{f.content[:800]}"
            for f in files[:15]
        ])

        issues_context = json.dumps(issues[:10], indent=2)

        prompt = f"""
You are an expert software engineer suggesting automated fixes for code issues.

Files:
{files_context}

Issues to Fix:
{issues_context}

For each issue, provide:
1. The exact code change needed
2. The type of fix
3. Confidence level
4. Estimated effort
5. Expected risk reduction

Respond ONLY with a valid JSON object matching this schema:
{{
    "fixes": [
        {{
            "issue_id": "string",
            "file": "string",
            "issue_type": "string",
            "current_code": "string",
            "suggested_fix": "string",
            "fix_type": "string",
            "confidence": int,
            "estimated_effort": "string",
            "risk_reduction": "string"
        }}
    ],
    "summary": {{
        "total_fixes": int,
        "critical_fixes": int,
        "high_fixes": int,
        "medium_fixes": int,
        "total_effort": "string",
        "estimated_risk_reduction": "string",
        "auto_fixable": bool
    }}
}}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.2,
                response_format=reply_format(AutoRemediationResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            return result
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in auto remediation engine: {e}")
            return {
                "fixes": [],
                "summary": {
                    "total_fixes": 0,
                    "critical_fixes": 0,
                    "high_fixes": 0,
                    "medium_fixes": 0,
                    "total_effort": "0 hours",
                    "estimated_risk_reduction": "0 points",
                    "auto_fixable": False
                }
            }
