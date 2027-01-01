from typing import List, Dict, Any

from models import FileEntry, EngineeringCostResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format


class EngineeringCostEngine:
    @staticmethod
    def analyze_cost(files: List[FileEntry]) -> Dict[str, Any]:
        """
        Estimates the engineering effort for maintenance, refactoring, and support.
        """
        if USE_MOCK:
            return {
                "maintenance_cost_level": "Medium",
                "refactoring_cost_level": "High",
                "testing_cost_level": "High",
                "migration_cost_level": "Medium",
                "support_cost_level": "Low",
                "module_breakdown": [
                    {
                        "module": "Authentication Module",
                        "maintenance_cost": "High",
                        "reason": "High complexity and coupling with core services"
                    },
                    {
                        "module": "Payment Service",
                        "maintenance_cost": "Critical",
                        "reason": "Direct impact on revenue; high testing overhead"
                    }
                ]
            }

        files_context = "\n\n".join([f"File: {f.name}\n{f.content[:500]}" for f in files[:15]])

        prompt = f"""
You are an AI Engineering Cost Analyzer. Evaluate the repository to estimate the engineering cost (Low/Medium/High/Critical) for maintenance, refactoring, testing, and support. Provide a breakdown by module.

Files:
{files_context}

Respond ONLY with a valid JSON object matching this schema:
{{
    "maintenance_cost_level": "Low|Medium|High|Critical",
    "refactoring_cost_level": "Low|Medium|High|Critical",
    "testing_cost_level": "Low|Medium|High|Critical",
    "migration_cost_level": "Low|Medium|High|Critical",
    "support_cost_level": "Low|Medium|High|Critical",
    "module_breakdown": [
        {{
            "module": "string",
            "maintenance_cost": "Low|Medium|High|Critical",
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
                response_format=reply_format(EngineeringCostResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            return result
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in engineering cost engine: {e}")
            return {
                "maintenance_cost_level": "Unknown",
                "refactoring_cost_level": "Unknown",
                "testing_cost_level": "Unknown",
                "migration_cost_level": "Unknown",
                "support_cost_level": "Unknown",
                "module_breakdown": []
            }
