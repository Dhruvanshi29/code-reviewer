import json
from typing import List, Dict, Any
from groq import Groq
import os

from models import FileEntry
from services.groq_config import DEFAULT_GROQ_MODEL

client = Groq(api_key=os.getenv("GROQ_API_KEY", "mock-key"))
USE_MOCK = os.getenv("USE_MOCK", "true").lower() == "true"

class ReleaseReadinessEngine:
    @staticmethod
    def calculate_readiness(files: List[FileEntry]) -> Dict[str, Any]:
        """
        Aggregates testing, security, and complexity to predict if the repository is ready for release.
        """
        if USE_MOCK:
            return {
                "security_score": 88.0,
                "testing_score": 79.0,
                "performance_score": 84.0,
                "complexity_score": 81.0,
                "overall_score": 83.0,
                "status": "Ready For Release"
            }

        prompt = f"""
You are an AI Release Readiness Engine. Evaluate the repository to determine release readiness out of 100.

Respond ONLY with a valid JSON object matching this schema:
{{
    "security_score": float,
    "testing_score": float,
    "performance_score": float,
    "complexity_score": float,
    "overall_score": float,
    "status": "Ready For Release|Needs Work|Not Ready"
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
            print(f"Error in release readiness engine: {e}")
            return {
                "security_score": 0.0,
                "testing_score": 0.0,
                "performance_score": 0.0,
                "complexity_score": 0.0,
                "overall_score": 0.0,
                "status": "Unknown"
            }
