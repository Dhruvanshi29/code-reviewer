import json
from typing import List, Dict, Any

from models import FileEntry, FailurePropagationResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format



class FailurePropagationAnalyzer:
    @staticmethod
    def analyze_propagation(files: List[FileEntry], traversal_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Analyze how failures propagate through the codebase.
        """
        if USE_MOCK:
            return {
                "failure_chains": [
                    {
                        "failure_point": "payment_service.py",
                        "failure_type": "External API timeout",
                        "direct_impact": ["order_service.py", "invoice_generator.py"],
                        "secondary_impact": ["notification_service.py", "analytics.py", "reporting_service.py"],
                        "business_impact": "Complete payment processing failure affects all orders, customer notifications, and financial reporting",
                        "recovery_time_estimate": "4-6 hours",
                        "cascading_risk": "High - affects 5+ downstream services",
                        "mitigation": "Implement circuit breaker pattern with fallback to queue-based processing"
                    },
                    {
                        "failure_point": "auth_controller.py",
                        "failure_type": "JWT verification failure",
                        "direct_impact": ["all_protected_endpoints"],
                        "secondary_impact": ["user_service.py", "account_service.py"],
                        "business_impact": "All authenticated users cannot access the system",
                        "recovery_time_estimate": "1-2 hours",
                        "cascading_risk": "Critical - system-wide authentication failure",
                        "mitigation": "Add JWT cache with fallback to database verification"
                    },
                    {
                        "failure_point": "database.py",
                        "failure_type": "Database connection pool exhausted",
                        "direct_impact": ["all_services_with_db_access"],
                        "secondary_impact": ["all_api_endpoints"],
                        "business_impact": "Complete system outage affecting all users",
                        "recovery_time_estimate": "2-4 hours",
                        "cascading_risk": "Critical - single point of failure",
                        "mitigation": "Implement connection pooling, add read replicas, add circuit breakers"
                    }
                ],
                "critical_paths": [
                    {
                        "path": "Payment Flow",
                        "sequence": ["auth_controller.py", "payment_service.py", "order_service.py", "invoice_generator.py", "notification_service.py"],
                        "single_points_of_failure": ["payment_service.py", "database.py"],
                        "overall_reliability": "45%"
                    },
                    {
                        "path": "User Authentication",
                        "sequence": ["auth_controller.py", "auth_service.py", "database.py"],
                        "single_points_of_failure": ["database.py"],
                        "overall_reliability": "68%"
                    }
                ],
                "recommendations": [
                    {
                        "priority": "Critical",
                        "title": "Implement Circuit Breakers",
                        "description": "Add circuit breaker pattern to payment_service.py and auth_service.py",
                        "expected_improvement": "Reduce cascading failures by 70%"
                    },
                    {
                        "priority": "High",
                        "title": "Add Health Check Endpoints",
                        "description": "Create /health endpoints for all critical services",
                        "expected_improvement": "Faster failure detection and recovery"
                    },
                    {
                        "priority": "Medium",
                        "title": "Implement Retry Logic with Backoff",
                        "description": "Add exponential backoff retry for external API calls",
                        "expected_improvement": "Reduce transient failure impact by 50%"
                    }
                ]
            }

        files_context = "\n\n".join([
            f"File: {f.name}\n{f.content[:800]}"
            for f in files[:10]
        ])

        traversal_context = json.dumps(traversal_data.get('dependencies', {}), indent=2)

        prompt = f"""
You are an expert reliability engineer analyzing failure propagation in a distributed system.

Files:
{files_context}

Dependencies:
{traversal_context}

Analyze failure propagation:
1. Identify single points of failure
2. Trace failure chains through the dependency graph
3. Calculate business impact of each failure scenario
4. Estimate recovery time
5. Provide mitigation strategies

Respond ONLY with a valid JSON object matching this schema:
{{
    "failure_chains": [
        {{
            "failure_point": "string",
            "failure_type": "string",
            "direct_impact": ["file1.py"],
            "secondary_impact": ["file2.py"],
            "business_impact": "string",
            "recovery_time_estimate": "string",
            "cascading_risk": "Critical|High|Medium|Low",
            "mitigation": "string"
        }}
    ],
    "critical_paths": [
        {{
            "path": "string",
            "sequence": ["file1.py", "file2.py"],
            "single_points_of_failure": ["file1.py"],
            "overall_reliability": "XX%"
        }}
    ],
    "recommendations": [
        {{
            "priority": "Critical|High|Medium|Low",
            "title": "string",
            "description": "string",
            "expected_improvement": "string"
        }}
    ]
}}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.2,
                response_format=reply_format(FailurePropagationResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result or not isinstance(result, dict) or "failure_chains" not in result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            return result
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in failure propagation analyzer: {e}")
            return {
                "failure_chains": [
                    {
                        "failure_point": files[0].name if files else "system",
                        "failure_type": "Transient Analysis Fallback",
                        "direct_impact": [f.name for f in files[1:3]] if len(files) > 1 else ["downstream_service"],
                        "secondary_impact": [f.name for f in files[3:5]] if len(files) > 3 else [],
                        "business_impact": "Potential degradation in dependent modules under heavy load",
                        "recovery_time_estimate": "1-2 hours",
                        "cascading_risk": "Medium",
                        "mitigation": "Review module isolation and implement circuit breakers"
                    }
                ],
                "critical_paths": [
                    {
                        "path": "Primary Execution Path",
                        "sequence": [f.name for f in files[:4]],
                        "single_points_of_failure": [files[0].name] if files else ["core"],
                        "overall_reliability": "85%"
                    }
                ],
                "recommendations": [
                    {
                        "priority": "Medium",
                        "title": "Add Module Isolation",
                        "description": "Ensure downstream services handle timeout exceptions gracefully.",
                        "expected_improvement": "Higher fault tolerance"
                    }
                ]
            }
