import json
from typing import List, Dict, Any
from groq import Groq
import os

from models import FileEntry
from services.groq_config import DEFAULT_GROQ_MODEL

client = Groq(api_key=os.getenv("GROQ_API_KEY", "mock-key"))
USE_MOCK = os.getenv("USE_MOCK", "true").lower() == "true"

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

        prompt = f"""
You are an AI Tech Lead onboarding a new engineer. Based on the files in the repository, generate a 3-day learning plan and identify critical system components.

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
                response_format={"type": "json_object"}
            )
            return json.loads(response.choices[0].message.content)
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
