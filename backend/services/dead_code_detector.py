import json
from typing import List, Dict, Any

from models import FileEntry, DeadCodeResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format
from services.repo_context import repository_context


class DeadCodeDetector:
    @staticmethod
    def detect_dead_code(files: List[FileEntry], traversal_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Scans for unused functions, classes, and APIs.
        """
        if USE_MOCK:
            return {
                "dead_code": [
                    {
                        "file_name": "legacy_payment.py",
                        "entity_type": "Module",
                        "entity_name": "legacy_payment",
                        "confidence": 95.0,
                        "reason": "Referenced never in imports or relationships. Safe to remove."
                    },
                    {
                        "file_name": "utils/string_helpers.py",
                        "entity_type": "Function",
                        "entity_name": "capitalize_all",
                        "confidence": 88.0,
                        "reason": "Function is exported but never imported or called in the repository."
                    }
                ]
            }

        prompt = f"""
You are an expert AI Software Architect. Analyze the repository files and relationships to find Dead Code.
Look for unused functions, unused classes, dead APIs, or entirely unused modules.

Imports Map: {json.dumps(traversal_data.get('imports', {}))}
Relationships Map: {json.dumps(traversal_data.get('relationships', {}))}

Only name files, functions and services that appear here:
{repository_context(files)}

Respond ONLY with a valid JSON object matching this schema:
{{
    "dead_code": [
        {{
            "file_name": "string",
            "entity_type": "Function|Class|Module|API",
            "entity_name": "string",
            "confidence": float (0-100),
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
                response_format=reply_format(DeadCodeResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            return result
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in dead code detector: {e}")
            return {"dead_code": []}
