from typing import List, Dict, Any

from models import FileEntry, OnboardingAssistantResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format


class OnboardingAssistantEngine:
    @staticmethod
    def generate_onboarding_plan(files: List[FileEntry]) -> Dict[str, Any]:
        """
        Acts like a senior engineer onboarding a new developer with a daily learning plan.
        """
        if USE_MOCK:
            return {
                "learning_plan": [
                    {"day": 1, "topics": ["Authentication flow", "User Service architecture", "Database Models overview"]},
                    {"day": 2, "topics": ["Order Processing Flow", "Payment Integration (Stripe)", "Notification dispatcher"]},
                    {"day": 3, "topics": ["Running local tests", "Deployment pipeline", "Common debugging practices"]}
                ],
                "critical_files": ["auth_service.py", "payment_service.py"],
                "critical_services": ["User Service", "Payment Service"],
                "important_apis": ["POST /login", "POST /checkout"],
                "important_database_tables": ["users", "orders", "payments"],
                "key_business_flows": ["User Registration", "Checkout and Billing"]
            }

        files_context = "\n\n".join([f"File: {f.name}\n{f.content[:500]}" for f in files[:15]])

        prompt = f"""
You are an AI Tech Lead onboarding a new engineer. Based on the files in the repository, generate a 3-day learning plan and identify critical system components.

Files:
{files_context}

Respond ONLY with a valid JSON object matching this schema:
{{
    "learning_plan": [
        {{"day": 1, "topics": ["topic1", "topic2"]}}
    ],
    "critical_files": ["file.py"],
    "critical_services": ["Service Name"],
    "important_apis": ["GET /api"],
    "important_database_tables": ["table_name"],
    "key_business_flows": ["Flow description"]
}}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.3,
                response_format=reply_format(OnboardingAssistantResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            return result
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in onboarding assistant engine: {e}")
            return {
                "learning_plan": [],
                "critical_files": [],
                "critical_services": [],
                "important_apis": [],
                "important_database_tables": [],
                "key_business_flows": []
            }
