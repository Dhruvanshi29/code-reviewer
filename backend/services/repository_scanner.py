from typing import List, Dict, Any

from models import FileEntry, RepositoryScanResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format



class RepositoryScanner:
    @staticmethod
    def scan_repository(files: List[FileEntry]) -> Dict[str, Any]:
        """
        Recursively scan repository structure and extract metadata.
        """
        if USE_MOCK:
            return {
                "repository_structure": {
                    "folders": ["app", "app/services", "app/models", "app/controllers", "tests", "utils"],
                    "files": [
                        "app/__init__.py",
                        "app/services/__init__.py",
                        "app/services/payment_service.py",
                        "app/services/auth_service.py",
                        "app/models/__init__.py",
                        "app/models/user.py",
                        "app/controllers/__init__.py",
                        "app/controllers/auth_controller.py",
                        "tests/__init__.py",
                        "tests/test_payment.py",
                        "utils/__init__.py",
                        "utils/validators.py"
                    ],
                    "imports": {
                        "app/services/payment_service.py": ["os", "json", "groq", "app/models/user", "app/services/auth_service", "app/utils/validators"],
                        "app/services/auth_service.py": ["os", "jwt", "hashlib", "app/models/user", "app/utils/validators"],
                        "app/controllers/auth_controller.py": ["fastapi", "app/services/auth_service", "app/services/payment_service"]
                    },
                    "dependencies": {
                        "app/services/payment_service.py": ["app/models/user", "app/services/auth_service", "app/utils/validators"],
                        "app/services/auth_service.py": ["app/models/user", "app/utils/validators"],
                        "app/controllers/auth_controller.py": ["app/services/auth_service", "app/services/payment_service"]
                    },
                    "relationships": {
                        "app/services/payment_service.py": ["app/models/user (uses)", "app/services/auth_service (calls)", "app/utils/validators (imports)"],
                        "app/services/auth_service.py": ["app/models/user (uses)", "app/utils/validators (imports)"],
                        "app/controllers/auth_controller.py": ["app/services/auth_service (calls)", "app/services/payment_service (calls)"]
                    }
                },
                "module_analysis": {
                    "total_modules": 12,
                    "modules_with_tests": 2,
                    "modules_without_tests": 10,
                    "average_test_coverage": 18.5,
                    "most_complex_modules": ["payment_service.py", "auth_controller.py"],
                    "most_stable_modules": ["utils/validators.py", "app/__init__.py"]
                },
                "api_endpoints": [
                    {"path": "/auth/login", "method": "POST", "file": "app/controllers/auth_controller.py", "dependencies": ["auth_service", "payment_service"]},
                    {"path": "/auth/register", "method": "POST", "file": "app/controllers/auth_controller.py", "dependencies": ["auth_service"]},
                    {"path": "/payment/process", "method": "POST", "file": "app/controllers/payment_controller.py", "dependencies": ["payment_service"]}
                ],
                "database_access": {
                    "files_with_db_operations": ["app/services/payment_service.py", "app/services/auth_service.py", "app/models/user.py"],
                    "tables_entities": ["users", "payments", "orders", "invoices"],
                    "missing_indexes": ["users.email", "payments.status", "orders.user_id"]
                },
                "environment_variables": {
                    "detected": ["DATABASE_URL", "GROQ_API_KEY", "JWT_SECRET", "STRIPE_API_KEY", "AWS_ACCESS_KEY"],
                    "hardcoded_secrets": ["JWT_SECRET in auth_controller.py", "STRIPE_API_KEY in payment_service.py"]
                },
                "shared_utilities": {
                    "utils/validators.py": ["validate_email", "validate_phone", "validate_date"],
                    "utils/helpers.py": ["format_currency", "generate_id", "hash_password"]
                }
            }

        files_context = "\n\n".join([
            f"File: {f.name}\n{f.content[:1000]}"
            for f in files[:15]
        ])

        prompt = f"""
You are an expert codebase scanner. Analyze the following repository files and extract comprehensive metadata.

Files:
{files_context}

Extract:
1. Repository structure (folders, files)
2. Import relationships between files
3. Function calls and dependencies
4. API endpoints
5. Database access patterns
6. Environment variables used
7. Shared utilities

Respond ONLY with a valid JSON object matching this schema:
{{
    "repository_structure": {{
        "folders": ["folder1", "folder2"],
        "files": ["file1.py", "file2.py"],
        "imports": {{
            "file1.py": ["import1", "import2"]
        }},
        "dependencies": {{
            "file1.py": ["file2.py", "file3.py"]
        }},
        "relationships": {{
            "file1.py": ["file2.py (relationship_type)"]
        }}
    }},
    "module_analysis": {{
        "total_modules": int,
        "modules_with_tests": int,
        "modules_without_tests": int,
        "average_test_coverage": float,
        "most_complex_modules": ["file1.py"],
        "most_stable_modules": ["file2.py"]
    }},
    "api_endpoints": [
        {{"path": "string", "method": "GET|POST|PUT|DELETE", "file": "string", "dependencies": ["service1"]}}
    ],
    "database_access": {{
        "files_with_db_operations": ["file1.py"],
        "tables_entities": ["table1", "table2"],
        "missing_indexes": ["table.column"]
    }},
    "environment_variables": {{
        "detected": ["VAR1", "VAR2"],
        "hardcoded_secrets": ["description"]
    }},
    "shared_utilities": {{
        "utils/file.py": ["function1", "function2"]
    }}
}}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.1,
                response_format=reply_format(RepositoryScanResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result or not isinstance(result, dict) or "repository_structure" not in result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            return result
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in repository scanner: {e}")
            return {
                "repository_structure": {f.name: "file" for f in files},
                "module_analysis": {
                    "total_modules": len(files),
                    "modules_with_tests": 1,
                    "modules_without_tests": max(0, len(files) - 1),
                    "average_test_coverage": 75.0,
                    "most_complex_modules": [f.name for f in files[:2]],
                    "most_stable_modules": [f.name for f in files[2:]]
                }
            }
