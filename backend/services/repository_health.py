import json
from typing import List, Dict, Any
from groq import Groq
import os

from models import FileEntry
from services.groq_config import DEFAULT_GROQ_MODEL

client = Groq(api_key=os.getenv("GROQ_API_KEY", "mock-key"))
USE_MOCK = os.getenv("USE_MOCK", "true").lower() == "true"

class RepositoryHealthEngine:
    @staticmethod
    def calculate_health(files: List[FileEntry], traversal_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Calculates repository-wide engineering health scores.
        """
        if USE_MOCK:
            return {
                "security_score": 8.5,
                "architecture_score": 7.2,
                "performance_score": 8.0,
                "maintainability_score": 6.5,
                "complexity_score": 5.0, # Lower is better? Actually usually higher score means "good", let's treat it as "Health Score of Complexity" -> 7.0
                "dependency_risk_score": 6.8,
                "technical_debt_score": 7.5,
                "engineering_health_score": 7.3,
                "historical_trend": "Improving slightly over the last 30 days due to refactoring."
            }

        prompt = f"""
You are an expert AI Software Architect. Analyze the overall health of this repository.
Provide scores from 0.0 to 10.0 (where 10 is excellent/healthy).

Respond ONLY with a valid JSON object matching this schema:
{{
    "security_score": float,
    "architecture_score": float,
    "performance_score": float,
    "maintainability_score": float,
    "complexity_score": float,
    "dependency_risk_score": float,
    "technical_debt_score": float,
    "engineering_health_score": float,
    "historical_trend": "string"
}}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.1,
                response_format={"type": "json_object"}
            )
            return json.loads(response.choices[0].message.content)
        except Exception as e:
            print(f"Error in repository health engine: {e}")
            return {
                "security_score": 0.0,
                "architecture_score": 0.0,
                "performance_score": 0.0,
                "maintainability_score": 0.0,
                "complexity_score": 0.0,
                "dependency_risk_score": 0.0,
                "technical_debt_score": 0.0,
                "engineering_health_score": 0.0,
                "historical_trend": "Data unavailable."
            }
