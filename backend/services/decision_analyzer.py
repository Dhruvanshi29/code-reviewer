from typing import List, Dict, Any

from models import FileEntry, DecisionAnalyzerResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format
from services.repo_context import repository_context


class DecisionAnalyzerEngine:
    @staticmethod
    def analyze_decision(question: str, files: List[FileEntry]) -> Dict[str, Any]:
        """
        Infers the 'why' behind architectural patterns based on code evidence.
        """
        if USE_MOCK:
            return {
                "decision": "JWT Authentication",
                "evidence": ["Stateless scaling required", "Mobile client compatibility needed"],
                "confidence_score": "92%",
                "files_supporting": ["auth_service.py", "jwt_utils.py", "middleware.py"]
            }

        prompt = f"""
You are an AI Architectural Decision Analyzer. Given a question about architecture, infer the decision and the evidence for it from the codebase.

Question: {question}

Base the answer on this repository. Name only files that exist in it, and say so if the request does not apply to it.
{repository_context(files)}

Respond ONLY with a valid JSON object matching this schema:
{{
    "decision": "string",
    "evidence": ["string"],
    "confidence_score": "percentage string",
    "files_supporting": ["string"]
}}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.2,
                response_format=reply_format(DecisionAnalyzerResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            return result
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in decision analyzer engine: {e}")
            return {
                "decision": "Unknown",
                "evidence": [],
                "confidence_score": "0%",
                "files_supporting": []
            }
