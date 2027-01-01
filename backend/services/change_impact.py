import json
from typing import List, Dict, Any

from models import FileEntry, ChangeImpactResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format
from services.repo_context import repository_context


class ChangeImpactAnalyzer:
    @staticmethod
    def calculate_blast_radius(target_file: str, files: List[FileEntry], traversal_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Calculates blast radius when a file is changed.
        """
        if USE_MOCK:
            return {
                "target_file": target_file,
                "affected_files": ["order_service.py", "invoice_service.py", "notification_service.py"],
                "affected_endpoints": ["POST /checkout", "GET /invoice/{id}"],
                "affected_workflows": ["User Checkout", "Monthly Billing"],
                "blast_radius": "High - Changes to this core service affect 3 downstream services and 2 major workflows."
            }

        prompt = f"""
You are an expert AI Software Architect. A developer wants to modify '{target_file}'.
Using the repository structure and dependencies, predict the impact blast radius.

Dependencies Map: {json.dumps(traversal_data.get('dependencies', {}))}
Relationships Map: {json.dumps(traversal_data.get('relationships', {}))}

Only name files, functions and services that appear here:
{repository_context(files)}

Respond ONLY with a valid JSON object matching this schema:
{{
    "target_file": "{target_file}",
    "affected_files": ["file1", "file2"],
    "affected_endpoints": ["endpoint1"],
    "affected_workflows": ["workflow name"],
    "blast_radius": "Low/Medium/High - Explanation"
}}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.2,
                response_format=reply_format(ChangeImpactResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            return result
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in change impact analyzer: {e}")
            return {
                "target_file": target_file,
                "affected_files": [],
                "affected_endpoints": [],
                "affected_workflows": [],
                "blast_radius": "Unknown"
            }
