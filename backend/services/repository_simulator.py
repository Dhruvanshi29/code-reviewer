import json
import os
from typing import List, Dict, Any

from models import FileEntry
from services.groq_config import DEFAULT_GROQ_MODEL, client, extract_json_payload

USE_MOCK = os.getenv("USE_MOCK", "true").lower() == "true"

class RepositorySimulator:
    @staticmethod
    def simulate_scenario(scenario: str, files: List[FileEntry], traversal_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Simulates "What If" scenarios and outputs a failure chain.
        """
        if USE_MOCK:
            return {
                "scenario": scenario,
                "failure_chain": [
                    "Payment API fails",
                    "Order Processing Fails",
                    "Invoice Generation Stops",
                    "Notifications Not Sent"
                ],
                "impact_level": "Critical - Halts core business workflow."
            }

        prompt = f"""
You are an expert AI Software Architect. Simulate the following failure scenario using the repository relationships.

Scenario: {scenario}
Dependencies Map: {json.dumps(traversal_data.get('dependencies', {}))}

Respond ONLY with a valid JSON object matching this schema:
{{
    "scenario": "{scenario}",
    "failure_chain": ["Step 1 fails", "Step 2 fails"],
    "impact_level": "Low/Medium/High/Critical - Short explanation"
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
            print(f"Error in repository simulator: {e}")
            return {
                "scenario": scenario,
                "failure_chain": [],
                "impact_level": "Unknown"
            }
