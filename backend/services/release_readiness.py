from typing import List, Dict, Any

from models import FileEntry, ReleaseReadinessResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format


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

        files_context = "\n\n".join([f"File: {f.name}\n{f.content[:500]}" for f in files[:15]])

        prompt = f"""
You are an AI Release Readiness Engine. Evaluate the repository to determine release readiness out of 100.

Files:
{files_context}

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
                response_format=reply_format(ReleaseReadinessResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            return result
        except LLMUnavailableError:
            raise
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
