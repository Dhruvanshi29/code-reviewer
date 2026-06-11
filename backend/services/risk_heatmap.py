import json
from typing import List, Dict, Any
from groq import Groq
import os

from models import FileEntry
from services.groq_config import DEFAULT_GROQ_MODEL

client = Groq(api_key=os.getenv("GROQ_API_KEY", "mock-key"))
USE_MOCK = os.getenv("USE_MOCK", "true").lower() == "true"

class RiskHeatmapEngine:
    @staticmethod
    def generate_heatmap(files: List[FileEntry]) -> Dict[str, Any]:
        """
        Visualizes risk across the repository, categorizing files.
        """
        if USE_MOCK:
            return {
                "critical_files": ["payment_service.py", "auth_controller.py"],
                "high_risk_files": ["user_service.py", "invoice_generator.py"],
                "medium_risk_files": ["database.py", "utils.py"],
                "low_risk_files": ["README.md", "constants.py"]
            }

        prompt = f"""
You are an AI Risk Heatmap Generator. Categorize the provided repository files into Critical, High, Medium, and Low risk buckets based on their names and typical engineering patterns.

Respond ONLY with a valid JSON object matching this schema:
{{
    "critical_files": ["file_name"],
    "high_risk_files": ["file_name"],
    "medium_risk_files": ["file_name"],
    "low_risk_files": ["file_name"]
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
            print(f"Error in risk heatmap engine: {e}")
            return {
                "critical_files": [],
                "high_risk_files": [],
                "medium_risk_files": [],
                "low_risk_files": []
            }
