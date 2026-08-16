import json
import os
from typing import List, Dict, Any

from models import FileEntry
from services.groq_config import DEFAULT_GROQ_MODEL, client, extract_json_payload

USE_MOCK = os.getenv("USE_MOCK", "true").lower() == "true"

class DependencyMapper:
    @staticmethod
    def generate_dependency_maps(files: List[FileEntry], traversal_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Visualizes repository relationships by generating file, module, and service dependency maps.
        """
        if USE_MOCK:
            return {
                "file_dependencies": {
                    "payment_service.py": ["order_service.py", "db_utils.py"],
                    "order_service.py": ["user_service.py"]
                },
                "module_dependencies": {
                    "payments": ["orders", "database"],
                    "orders": ["users", "inventory"]
                },
                "service_dependencies": {
                    "Payment Service": ["Order Service", "Stripe API"],
                    "Order Service": ["User Service"]
                }
            }

        prompt = f"""
You are an expert AI Software Architect. Analyze the repository files and generate a hierarchical dependency map.
Provide dependencies grouped by files, modules (folders), and high-level services.

Imports Map: {json.dumps(traversal_data.get('imports', {}))}

Respond ONLY with a valid JSON object matching this schema:
{{
    "file_dependencies": {{"file.py": ["depends_on.py"]}},
    "module_dependencies": {{"module": ["depends_on_module"]}},
    "service_dependencies": {{"Service Name": ["Depends On Service Name"]}}
}}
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
            print(f"Error in dependency mapper: {e}")
            return {
                "file_dependencies": {},
                "module_dependencies": {},
                "service_dependencies": {}
            }
