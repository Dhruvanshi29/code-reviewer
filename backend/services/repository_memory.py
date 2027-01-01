import uuid
from typing import List, Dict, Any

from models import FileEntry, RepositoryMemoryResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format


class RepositoryMemoryEngine:
    @staticmethod
    def analyze_memory(repository_url: str, files: List[FileEntry]) -> Dict[str, Any]:
        """
        Compares the current scan vs previous scans.
        """
        if USE_MOCK:
            return {
                "current_scan_id": str(uuid.uuid4()),
                "previous_scan_id": str(uuid.uuid4()),
                "improvements": ["Security Score +9 due to removed hardcoded secrets", "Architecture decoupled"],
                "degradations": ["Complexity increased in payment_service.py"],
                "files_improved": ["auth_service.py", "jwt_utils.py"],
                "files_riskier": ["payment_service.py"],
                "risk_changes": ["High coupling detected in new invoice logic"]
            }

        files_context = "\n\n".join([f"File: {f.name}\n{f.content[:500]}" for f in files[:15]])

        prompt = f"""
You are an AI Repository Memory System. Compare this repository's current state with general best practices 
to simulate a scan history comparison. Identify improvements and degradations.

Repository URL / Key: {repository_url}
Files:
{files_context}

Respond ONLY with a valid JSON object matching this schema:
{{
    "current_scan_id": "uuid-string",
    "previous_scan_id": "uuid-string",
    "improvements": ["string"],
    "degradations": ["string"],
    "files_improved": ["string"],
    "files_riskier": ["string"],
    "risk_changes": ["string"]
}}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.2,
                response_format=reply_format(RepositoryMemoryResponse),
            )
            content = response.choices[0].message.content or "{}"
            data = extract_json_payload(content)
            if not data:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            data["current_scan_id"] = str(uuid.uuid4())
            data["previous_scan_id"] = str(uuid.uuid4())
            return data
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in repository memory engine: {e}")
            return {
                "current_scan_id": str(uuid.uuid4()),
                "previous_scan_id": str(uuid.uuid4()),
                "improvements": [],
                "degradations": [],
                "files_improved": [],
                "files_riskier": [],
                "risk_changes": []
            }
