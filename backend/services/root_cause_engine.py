import json
import os
from typing import List, Dict, Any

from models import FileEntry
from services.groq_config import DEFAULT_GROQ_MODEL, client, extract_json_payload

USE_MOCK = os.getenv("USE_MOCK", "true").lower() == "true"

class RootCauseEngine:
    @staticmethod
    def trace_root_cause(issue: str, files: List[FileEntry], traversal_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Traces a high-level issue down to its root cause using the dependency map.
        """
        if USE_MOCK:
            return {
                "issue": issue,
                "root_cause": "Missing database index on user_id column causing full table scans during authentication.",
                "affected_files": ["user_repository.py", "auth_service.py"],
                "affected_modules": ["auth", "database"],
                "recommended_fix": "Add a composite index on (user_id, status) in the users table."
            }

        prompt = f"""
You are an expert AI Software Architect. Trace the following issue to its root cause in the repository.

Issue: {issue}
Dependencies Map: {json.dumps(traversal_data.get('dependencies', {}))}

Respond ONLY with a valid JSON object matching this schema:
{{
    "issue": "{issue}",
    "root_cause": "Detailed explanation of the root cause",
    "affected_files": ["file1.py"],
    "affected_modules": ["module_name"],
    "recommended_fix": "Actionable fix description"
}}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.2,
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result:
                raise ValueError("Empty or invalid JSON returned")
            return result
        except Exception as e:
            print(f"Error in root cause engine: {e}")
            return {
                "issue": issue,
                "root_cause": "Unknown",
                "affected_files": [],
                "affected_modules": [],
                "recommended_fix": "Investigate further."
            }
