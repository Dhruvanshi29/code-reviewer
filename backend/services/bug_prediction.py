from typing import List, Dict, Any

from models import FileEntry, BugPredictionResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format


class BugPredictionEngine:
    @staticmethod
    def predict_bugs(files: List[FileEntry]) -> Dict[str, Any]:
        """
        Predicts future problems before they occur based on complexity and coupling.
        """
        if USE_MOCK:
            return {
                "predictions": [
                    {
                        "file_name": "payment_service.py",
                        "complexity": "High",
                        "dependencies": 18,
                        "test_coverage": "22%",
                        "bug_risk": "92%",
                        "reason": "High coupling + low testing makes regressions highly likely."
                    },
                    {
                        "file_name": "auth_middleware.py",
                        "complexity": "Medium",
                        "dependencies": 5,
                        "test_coverage": "45%",
                        "bug_risk": "65%",
                        "reason": "Moderate complexity but lacking edge-case test coverage."
                    }
                ]
            }

        files_context = "\n\n".join([f"File: {f.name}\n{f.content[:500]}" for f in files[:15]])

        prompt = f"""
You are an AI Bug Prediction Engine. Analyze the repository files and predict future bugs based on complexity, dependencies, and hypothetical test coverage.

Files:
{files_context}

Respond ONLY with a valid JSON object matching this schema:
{{
    "predictions": [
        {{
            "file_name": "string",
            "complexity": "Low/Medium/High/Critical",
            "dependencies": int,
            "test_coverage": "percentage string",
            "bug_risk": "percentage string",
            "reason": "string"
        }}
    ]
}}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.2,
                response_format=reply_format(BugPredictionResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            return result
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in bug prediction engine: {e}")
            return {"predictions": []}
