import json
from typing import Dict, Any
from groq import Groq
import os

from services.groq_config import DEFAULT_GROQ_MODEL

client = Groq(api_key=os.getenv("GROQ_API_KEY", "mock-key"))
USE_MOCK = os.getenv("USE_MOCK", "true").lower() == "true"

class RepositoryTimelineEngine:
    @staticmethod
    def generate_timeline(repository_url: str) -> Dict[str, Any]:
        """
        Generates timeline snapshots showing repository evolution.
        """
        if USE_MOCK:
            return {
                "snapshots": [
                    {"month": "January", "health_score": 6.5, "architecture_score": 6.0, "technical_debt_score": 5.0, "complexity_score": 8.0, "risk_score": 7.5},
                    {"month": "February", "health_score": 7.0, "architecture_score": 6.5, "technical_debt_score": 6.0, "complexity_score": 7.5, "risk_score": 6.5},
                    {"month": "March", "health_score": 7.8, "architecture_score": 7.5, "technical_debt_score": 7.5, "complexity_score": 7.0, "risk_score": 5.0},
                    {"month": "April", "health_score": 8.2, "architecture_score": 8.0, "technical_debt_score": 8.0, "complexity_score": 6.5, "risk_score": 4.5}
                ],
                "evolution_summary": "The repository has steadily improved in architecture and reduced technical debt over the past 4 months due to aggressive refactoring efforts."
            }

        prompt = f"""
You are an AI Repository Timeline Analyzer. Generate a simulated 4-month historical evolution of health scores for a repository.

Respond ONLY with a valid JSON object matching this schema:
{{
    "snapshots": [
        {{
            "month": "Month Name",
            "health_score": float,
            "architecture_score": float,
            "technical_debt_score": float,
            "complexity_score": float,
            "risk_score": float
        }}
    ],
    "evolution_summary": "string"
}}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.3,
                response_format={"type": "json_object"}
            )
            return json.loads(response.choices[0].message.content)
        except Exception as e:
            print(f"Error in repository timeline engine: {e}")
            return {"snapshots": [], "evolution_summary": "Unknown"}
