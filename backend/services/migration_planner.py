from typing import List, Dict, Any

from models import FileEntry, MigrationPlannerResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format
from services.repo_context import repository_context


class MigrationPlannerEngine:
    @staticmethod
    def plan_migration(migration_goal: str, files: List[FileEntry]) -> Dict[str, Any]:
        """
        Generates phased execution plans for major architectural migrations.
        """
        if USE_MOCK:
            return {
                "affected_files": ["api_routes.py", "wsgi.py", "models.py"],
                "migration_phases": [
                    {"phase_number": 1, "name": "Create Skeleton", "description": "Initialize new framework structure alongside the old one."},
                    {"phase_number": 2, "name": "Migrate Authentication", "description": "Port over JWT auth handlers and middleware."},
                    {"phase_number": 3, "name": "Migrate Business Logic", "description": "Port over core routing and database models."},
                    {"phase_number": 4, "name": "Retire Old Framework", "description": "Remove legacy entrypoints and routing."}
                ],
                "risk_assessment": "High risk of broken client contracts during phase 3.",
                "effort_estimation": "Approximately 4 weeks for 2 backend engineers.",
                "rollback_strategy": "Keep the legacy service running on a separate port with a load balancer toggle until Phase 4 completes."
            }

        prompt = f"""
You are an AI Migration Planner. Create a structured migration plan for the following goal:
Goal: {migration_goal}

Base the answer on this repository. Name only files that exist in it, and say so if the request does not apply to it.
{repository_context(files)}

Respond ONLY with a valid JSON object matching this schema:
{{
    "affected_files": ["string"],
    "migration_phases": [
        {{"phase_number": 1, "name": "string", "description": "string"}}
    ],
    "risk_assessment": "string",
    "effort_estimation": "string",
    "rollback_strategy": "string"
}}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.2,
                response_format=reply_format(MigrationPlannerResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            return result
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in migration planner engine: {e}")
            return {
                "affected_files": [],
                "migration_phases": [],
                "risk_assessment": "Unknown",
                "effort_estimation": "Unknown",
                "rollback_strategy": "Unknown"
            }
