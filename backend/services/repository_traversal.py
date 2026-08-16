import os
from typing import List, Dict, Any

from models import FileEntry
from services.groq_config import DEFAULT_GROQ_MODEL, client, extract_json_payload

USE_MOCK = os.getenv("USE_MOCK", "true").lower() == "true"

class RepositoryTraversal:
    @staticmethod
    def traverse_repository(files: List[FileEntry]) -> Dict[str, Any]:
        """
        Takes a list of file entries (simulating an entire repository) and uses
        LLM to build a global map of dependencies, relationships, and structure.
        """
        if USE_MOCK:
            return {
                "repository_structure": {
                    "backend": {"type": "directory"},
                    "frontend": {"type": "directory"},
                },
                "folders": ["backend/services", "frontend/src/components"],
                "files": [f.name for f in files] if files else ["main.py", "App.tsx", "payment_service.py"],
                "imports": {
                    "payment_service.py": ["order_service.py", "auth_service.py"]
                },
                "dependencies": {
                    "payment_service.py": ["Stripe API", "PostgreSQL"]
                },
                "relationships": {
                    "App.tsx": ["api/reviewApi.ts", "components/ChatPanel.tsx"]
                }
            }
        
        file_list_context = "\n".join([f"File: {f.name}" for f in files])
        
        # Simplified for token limits: In a real system, you'd chunk this or use a vector DB.
        prompt = f"""
You are an expert AI Software Architect. Analyze the following repository structure and generate a complete repository map.
Respond ONLY with a valid JSON object matching this schema:
{{
  "repository_structure": {{}},
  "folders": ["list of detected folders"],
  "files": ["list of all files"],
  "imports": {{"filename.py": ["imported_file.py"]}},
  "dependencies": {{"filename": ["external dependency"]}},
  "relationships": {{"filename": ["depends on filename2"]}}
}}

Repository Files:
{file_list_context}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.1,
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result:
                raise ValueError("Empty or invalid JSON returned")
            return result
        except Exception as e:
            print(f"Error in repository traversal: {e}")
            return {
                "repository_structure": {},
                "folders": [],
                "files": [f.name for f in files],
                "imports": {},
                "dependencies": {},
                "relationships": {}
            }
