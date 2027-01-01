from typing import List, Dict, Any

from models import FileEntry, RiskHeatmapResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format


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

        files_context = "\n\n".join([f"File: {f.name}\n{f.content[:500]}" for f in files[:15]])

        prompt = f"""
You are an AI Risk Heatmap Generator. Categorize the provided repository files into Critical, High, Medium, and Low risk buckets based on their names and typical engineering patterns.

Files:
{files_context}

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
                response_format=reply_format(RiskHeatmapResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            return result
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in risk heatmap engine: {e}")
            return {
                "critical_files": [],
                "high_risk_files": [],
                "medium_risk_files": [],
                "low_risk_files": []
            }
