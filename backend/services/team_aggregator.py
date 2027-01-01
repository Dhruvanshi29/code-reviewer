import json
from typing import List, Dict, Any

from models import FileEntry, TeamAggregationResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format



class TeamAggregator:
    @staticmethod
    def aggregate_by_team(files: List[FileEntry], team_mapping: Dict[str, str]) -> Dict[str, Any]:
        """
        Aggregate risk scores and issues by team.
        """
        if USE_MOCK:
            return {
                "teams": [
                    {
                        "team_name": "Payment Team",
                        "files": ["payment_service.py", "invoice_generator.py", "billing_controller.py"],
                        "risk_score": 78,
                        "health_score": 6.2,
                        "critical_issues": 2,
                        "high_issues": 5,
                        "medium_issues": 8,
                        "top_issues": [
                            "SQL injection vulnerabilities in payment_service.py",
                            "Missing test coverage in invoice_generator.py"
                        ],
                        "recommendations": [
                            "Implement parameterized queries",
                            "Add unit tests for invoice generation"
                        ]
                    },
                    {
                        "team_name": "Auth Team",
                        "files": ["auth_controller.py", "auth_service.py", "jwt_middleware.py"],
                        "risk_score": 65,
                        "health_score": 7.5,
                        "critical_issues": 1,
                        "high_issues": 3,
                        "medium_issues": 6,
                        "top_issues": [
                            "JWT verification inconsistency",
                            "Missing rate limiting"
                        ],
                        "recommendations": [
                            "Standardize JWT verification across modules",
                            "Implement rate limiting middleware"
                        ]
                    },
                    {
                        "team_name": "Core Team",
                        "files": ["database.py", "utils.py", "config.py"],
                        "risk_score": 45,
                        "health_score": 8.1,
                        "critical_issues": 0,
                        "high_issues": 2,
                        "medium_issues": 4,
                        "top_issues": [
                            "Missing database indexes",
                            "Utility functions need refactoring"
                        ],
                        "recommendations": [
                            "Add composite indexes for frequently queried columns",
                            "Extract complex utility functions"
                        ]
                    }
                ],
                "summary": {
                    "total_teams": 3,
                    "average_risk_score": 62.7,
                    "average_health_score": 7.27,
                    "total_critical_issues": 3,
                    "total_high_issues": 10,
                    "team_with_highest_risk": "Payment Team",
                    "team_with_lowest_risk": "Core Team"
                }
            }

        files_context = "\n\n".join([
            f"File: {f.name}\n{f.content[:500]}"
            for f in files[:20]
        ])

        team_mapping_context = json.dumps(team_mapping, indent=2)

        prompt = f"""
You are an engineering manager analyzing team performance and code quality.

Files:
{files_context}

Team Mappings (file -> team):
{team_mapping_context}

Analyze:
1. Risk scores per team
2. Health scores per team
3. Issue distribution by team
4. Top issues for each team
5. Recommendations per team

Respond ONLY with a valid JSON object matching this schema:
{{
    "teams": [
        {{
            "team_name": "string",
            "files": ["file1.py"],
            "risk_score": int,
            "health_score": float,
            "critical_issues": int,
            "high_issues": int,
            "medium_issues": int,
            "top_issues": ["string"],
            "recommendations": ["string"]
        }}
    ],
    "summary": {{
        "total_teams": int,
        "average_risk_score": float,
        "average_health_score": float,
        "total_critical_issues": int,
        "total_high_issues": int,
        "team_with_highest_risk": "string",
        "team_with_lowest_risk": "string"
    }}
}}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.2,
                response_format=reply_format(TeamAggregationResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            return result
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in team aggregator: {e}")
            return {
                "teams": [],
                "summary": {
                    "total_teams": 0,
                    "average_risk_score": 0.0,
                    "average_health_score": 10.0,
                    "total_critical_issues": 0,
                    "total_high_issues": 0,
                    "team_with_highest_risk": "None",
                    "team_with_lowest_risk": "None"
                }
            }
