import json
from typing import List, Dict, Any

from models import FileEntry, CrossFileBugResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format



class CrossFileBugEngine:
    @staticmethod
    def analyze_cross_file_issues(files: List[FileEntry], traversal_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Detect issues that span multiple files.
        """
        if USE_MOCK:
            return {
                "findings": [
                    {
                        "issue_id": "CF-001",
                        "issue_type": "Authentication Inconsistency",
                        "severity": "Critical",
                        "problem": "JWT verification differs between auth_controller.py (HS256) and middleware.py (RS256)",
                        "files_involved": ["app/controllers/auth_controller.py", "app/middleware/jwt_middleware.py"],
                        "affected_functions": ["verify_token", "decode_token"],
                        "recommended_fix": "Standardize JWT algorithm to RS256 across all modules and extract verification to shared utility",
                        "estimated_fix_effort": "4 hours",
                        "security_risk": "Token validation bypass possible",
                        "code_duplication_score": 0.85
                    },
                    {
                        "issue_id": "CF-002",
                        "issue_type": "Duplicate Validation Logic",
                        "severity": "High",
                        "problem": "Email validation regex implemented differently in 3 files with inconsistent patterns",
                        "files_involved": ["app/services/user_service.py", "app/controllers/auth_controller.py", "app/controllers/signup_controller.py"],
                        "affected_functions": ["validate_email", "check_email_format"],
                        "recommended_fix": "Create app/utils/email_validator.py with single source of truth",
                        "estimated_fix_effort": "2 hours",
                        "security_risk": "Inconsistent validation may allow invalid data",
                        "code_duplication_score": 0.72
                    },
                    {
                        "issue_id": "CF-003",
                        "issue_type": "Circular Import",
                        "severity": "High",
                        "problem": "payment_service imports order_service, order_service imports payment_service",
                        "files_involved": ["app/services/payment_service.py", "app/services/order_service.py"],
                        "affected_functions": ["process_payment", "create_order"],
                        "recommended_fix": "Refactor to use event-driven architecture or dependency injection",
                        "estimated_fix_effort": "8 hours",
                        "security_risk": "Module initialization failures",
                        "code_duplication_score": 0.0
                    },
                    {
                        "issue_id": "CF-004",
                        "issue_type": "Inconsistent Error Handling",
                        "severity": "Medium",
                        "problem": "Error response formats differ across services (some use HTTP codes, others use custom status)",
                        "files_involved": ["app/services/payment_service.py", "app/services/auth_service.py", "app/services/user_service.py"],
                        "affected_functions": ["handle_error", "raise_exception"],
                        "recommended_fix": "Create app/utils/error_handler.py with standardized error responses",
                        "estimated_fix_effort": "3 hours",
                        "security_risk": "Information leakage through inconsistent error messages",
                        "code_duplication_score": 0.65
                    },
                    {
                        "issue_id": "CF-005",
                        "issue_type": "Shared Security Vulnerability",
                        "severity": "Critical",
                        "problem": "Hardcoded API keys found in multiple files (payment_service.py, auth_controller.py, database.py)",
                        "files_involved": ["app/services/payment_service.py", "app/controllers/auth_controller.py", "app/database.py"],
                        "affected_functions": ["get_stripe_client", "create_jwt", "get_db_connection"],
                        "recommended_fix": "Move all secrets to environment variables and use secrets manager in production",
                        "estimated_fix_effort": "2 hours",
                        "security_risk": "API key exposure in version control",
                        "code_duplication_score": 0.9
                    }
                ],
                "summary": {
                    "total_findings": 5,
                    "critical_issues": 2,
                    "high_issues": 2,
                    "medium_issues": 1,
                    "files_affected": 7,
                    "most_common_issue_type": "Code Duplication",
                    "overall_cross_file_risk": "High"
                }
            }

        files_context = "\n\n".join([
            f"File: {f.name}\n{f.content[:1000]}"
            for f in files[:15]
        ])

        traversal_context = json.dumps(traversal_data.get('relationships', {}), indent=2)

        prompt = f"""
You are an expert code quality engineer analyzing cross-file issues in a codebase.

Files:
{files_context}

Relationships:
{traversal_context}

Detect cross-file issues:
1. Authentication/authorization inconsistencies
2. Duplicate business logic
3. Circular imports
4. Inconsistent error handling
5. Shared security vulnerabilities
6. Naming inconsistencies
7. Broken dependency flows

Respond ONLY with a valid JSON object matching this schema:
{{
    "findings": [
        {{
            "issue_id": "string",
            "issue_type": "string",
            "severity": "Critical|High|Medium|Low",
            "problem": "string",
            "files_involved": ["file1.py", "file2.py"],
            "affected_functions": ["func1", "func2"],
            "recommended_fix": "string",
            "estimated_fix_effort": "string",
            "security_risk": "string",
            "code_duplication_score": float
        }}
    ],
    "summary": {{
        "total_findings": int,
        "critical_issues": int,
        "high_issues": int,
        "medium_issues": int,
        "files_affected": int,
        "most_common_issue_type": "string",
        "overall_cross_file_risk": "Critical|High|Medium|Low"
    }}
}}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.2,
                response_format=reply_format(CrossFileBugResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result or not isinstance(result, dict) or "findings" not in result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            return result
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in cross file bug engine: {e}")
            return {
                "findings": [],
                "summary": {
                    "total_cross_file_issues": 0,
                    "critical_issues": 0,
                    "high_issues": 0,
                    "medium_issues": 0,
                    "overall_cross_file_risk": "Low"
                }
            }
