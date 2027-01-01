from typing import List, Dict, Any

from models import FileEntry, RefactoringSimulatorResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format
from services.repo_context import repository_context


class RefactoringSimulatorEngine:
    @staticmethod
    def simulate_refactoring(scenario: str, files: List[FileEntry]) -> Dict[str, Any]:
        """
        Analyzes the blast radius and benefits of structural refactoring changes.
        """
        if USE_MOCK:
            return {
                "scenario": scenario,
                "benefits": ["Improved scalability", "Separation of concerns", "Easier testing"],
                "risks": ["Data consistency across services", "Network latency introduced"],
                "affected_files": ["payment_monolith.py", "order_monolith.py"],
                "affected_apis": ["POST /checkout", "GET /user/orders"],
                "affected_services": ["Payment Service", "Order Service"],
                "technical_debt_impact": "Reduces monolithic coupling but introduces distributed transaction complexity."
            }

        prompt = f"""
You are an AI Refactoring Simulator. Simulate the architectural impact of the following refactoring scenario:
Scenario: {scenario}

Base the answer on this repository. Name only files that exist in it, and say so if the request does not apply to it.
{repository_context(files)}

Respond ONLY with a valid JSON object matching this schema:
{{
    "scenario": "string",
    "benefits": ["string"],
    "risks": ["string"],
    "affected_files": ["string"],
    "affected_apis": ["string"],
    "affected_services": ["string"],
    "technical_debt_impact": "string"
}}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.2,
                response_format=reply_format(RefactoringSimulatorResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            return result
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in refactoring simulator engine: {e}")
            return {
                "scenario": scenario,
                "benefits": [],
                "risks": [],
                "affected_files": [],
                "affected_apis": [],
                "affected_services": [],
                "technical_debt_impact": "Unknown"
            }
