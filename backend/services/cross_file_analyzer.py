import json
from typing import List, Dict, Any

from models import FileEntry, CrossFileAnalysisResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format
from services.repo_context import repository_context


class CrossFileAnalyzer:
    @staticmethod
    def analyze_cross_file_logic(files: List[FileEntry], traversal_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Detects naming inconsistencies, duplicate business logic, circular dependencies.
        """
        if USE_MOCK:
            return {
                "findings": [
                    {
                        "issue_type": "Inconsistent Naming",
                        "severity": "Medium",
                        "problem": "user_id vs userId used across models and services",
                        "files_involved": ["user_service.py", "auth_controller.py"],
                        "recommended_fixes": ["Standardize to snake_case for Python, camelCase for TS"]
                    },
                    {
                        "issue_type": "Duplicate Logic",
                        "severity": "High",
                        "problem": "Duplicate email validation logic",
                        "files_involved": ["user_service.py", "signup_controller.py"],
                        "recommended_fixes": ["Extract to common/validators.py"]
                    }
                ]
            }

        prompt = f"""
You are an expert AI Software Architect. Analyze the repository files and relationships to find cross-file code smells.
Focus on:
1. Naming inconsistencies (e.g., user_id vs userId)
2. Duplicate business logic
3. Circular dependencies

Relationships: {json.dumps(traversal_data.get('relationships', {}))}
{repository_context(files)}

Respond ONLY with a valid JSON object matching this schema:
{{
    "findings": [
        {{
            "issue_type": "string",
            "severity": "High|Medium|Low",
            "problem": "string description",
            "files_involved": ["file1", "file2"],
            "recommended_fixes": ["fix1", "fix2"]
        }}
    ]
}}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.2,
                response_format=reply_format(CrossFileAnalysisResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            return result
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in cross file analyzer: {e}")
            return {"findings": []}
