import json
from typing import List, Dict, Any

from models import FileEntry, DependencyMapResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format
from services.repo_context import repository_context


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

Only name files, functions and services that appear here:
{repository_context(files)}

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
                response_format=reply_format(DependencyMapResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            # Imports read from the files are facts, so prefer them to the AI's list.
            if traversal_data.get("imports"):
                result["file_dependencies"] = traversal_data["imports"]
            return result
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in dependency mapper: {e}")
            return {
                "file_dependencies": {},
                "module_dependencies": {},
                "service_dependencies": {}
            }
