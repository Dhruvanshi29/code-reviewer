import json
from typing import List, Dict, Any
from groq import Groq
import os

from models import FileEntry
from services.groq_config import DEFAULT_GROQ_MODEL

client = Groq(api_key=os.getenv("GROQ_API_KEY", "mock-key"))
USE_MOCK = os.getenv("USE_MOCK", "true").lower() == "true"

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

Respond ONLY with a valid JSON object matching this schema:
{{
    "scenario": "{scenario}",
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
                response_format={"type": "json_object"}
            )
            return json.loads(response.choices[0].message.content)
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
