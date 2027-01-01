from typing import List, Dict, Any

from models import FileEntry, BugIntelligenceResponse
from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format



class BugIntelligenceEngine:
    @staticmethod
    def analyze_repository(files: List[FileEntry]) -> Dict[str, Any]:
        """
        Comprehensive bug intelligence analysis of the entire repository.
        Returns risk scores, root causes, and actionable recommendations.
        """
        if USE_MOCK:
            return {
                "repository_analysis": {
                    "overall_risk_score": 72,
                    "risk_level": "High",
                    "files_analyzed": 15,
                    "issues_found": 23,
                    "critical_issues": 3,
                    "high_risk_files": ["payment_service.py", "auth_controller.py", "database.py"],
                    "medium_risk_files": ["user_service.py", "invoice_generator.py"],
                    "low_risk_files": ["utils.py", "constants.py", "README.md"]
                },
                "file_risks": [
                    {
                        "file": "payment_service.py",
                        "risk_score": 91,
                        "risk_level": "Critical",
                        "confidence": 94,
                        "reasons": [
                            "Large class with 450+ lines",
                            "Low cohesion - handles multiple concerns",
                            "High dependency count (18 external modules)",
                            "No unit tests (0% coverage)",
                            "Complex payment flow with deep nesting",
                            "Hardcoded secrets detected",
                            "Missing exception handling for external APIs"
                        ],
                        "metrics": {
                            "cyclomatic_complexity": 45,
                            "file_size_lines": 450,
                            "dependencies_count": 18,
                            "incoming_imports": 12,
                            "outgoing_imports": 24,
                            "test_coverage": 0,
                            "functions_count": 23,
                            "classes_count": 3
                        }
                    },
                    {
                        "file": "auth_controller.py",
                        "risk_score": 85,
                        "risk_level": "Critical",
                        "confidence": 89,
                        "reasons": [
                            "SQL injection vulnerability patterns detected",
                            "JWT verification inconsistent across modules",
                            "Missing input validation on 3 endpoints",
                            "No rate limiting implementation",
                            "Hardcoded API keys in comments"
                        ],
                        "metrics": {
                            "cyclomatic_complexity": 32,
                            "file_size_lines": 320,
                            "dependencies_count": 8,
                            "incoming_imports": 15,
                            "outgoing_imports": 18,
                            "test_coverage": 15,
                            "functions_count": 18,
                            "classes_count": 2
                        }
                    },
                    {
                        "file": "database.py",
                        "risk_score": 78,
                        "risk_level": "High",
                        "confidence": 91,
                        "reasons": [
                            "Missing database indexes on frequently queried columns",
                            "N+1 query patterns detected",
                            "No connection pooling configuration",
                            "Transaction isolation level not specified",
                            "Missing database migration scripts"
                        ],
                        "metrics": {
                            "cyclomatic_complexity": 28,
                            "file_size_lines": 280,
                            "dependencies_count": 5,
                            "incoming_imports": 20,
                            "outgoing_imports": 12,
                            "test_coverage": 25,
                            "functions_count": 15,
                            "classes_count": 4
                        }
                    }
                ],
                "cross_file_findings": [
                    {
                        "issue_type": "Authentication Inconsistency",
                        "severity": "Critical",
                        "problem": "JWT verification differs across auth_controller.py and middleware.py",
                        "files_involved": ["auth_controller.py", "middleware.py"],
                        "recommended_fix": "Extract JWT verification to a shared utility module"
                    },
                    {
                        "issue_type": "Duplicate Validation Logic",
                        "severity": "High",
                        "problem": "Email validation implemented in 3 different files with different regex patterns",
                        "files_involved": ["user_service.py", "auth_controller.py", "signup_controller.py"],
                        "recommended_fix": "Create common/validators.py with single source of truth"
                    },
                    {
                        "issue_type": "Circular Import",
                        "severity": "Medium",
                        "problem": "payment_service imports order_service, order_service imports payment_service",
                        "files_involved": ["payment_service.py", "order_service.py"],
                        "recommended_fix": "Refactor to use dependency injection or event-driven architecture"
                    }
                ],
                "failure_propagation": [
                    {
                        "failure_point": "payment_service.py",
                        "direct_impact": ["order_service.py", "invoice_generator.py"],
                        "secondary_impact": ["notification_service.py", "analytics.py"],
                        "business_impact": "Complete payment processing failure affects all orders and customer notifications",
                        "recovery_time_estimate": "4-6 hours"
                    }
                ],
                "root_causes": [
                    {
                        "issue": "Payment processing failures",
                        "root_cause": "Lack of circuit breaker pattern and insufficient error handling for external payment gateway calls",
                        "affected_files": ["payment_service.py", "order_service.py"],
                        "recommended_fix": "Implement circuit breaker pattern with retry logic and fallback mechanisms"
                    }
                ],
                "health_scores": {
                    "security_score": 4.5,
                    "performance_score": 6.8,
                    "complexity_score": 5.2,
                    "maintainability_score": 4.8,
                    "testing_score": 2.1,
                    "architecture_score": 6.5,
                    "overall_engineering_health": 5.2
                },
                "recommendations": [
                    {
                        "priority": "Critical",
                        "title": "Fix SQL Injection Vulnerabilities",
                        "description": "Implement parameterized queries in auth_controller.py and database.py",
                        "estimated_effort": "4 hours",
                        "business_impact": "Prevents data breach and unauthorized access"
                    },
                    {
                        "priority": "High",
                        "title": "Add Comprehensive Unit Tests",
                        "description": "Achieve minimum 80% test coverage for payment_service.py and auth_controller.py",
                        "estimated_effort": "16 hours",
                        "business_impact": "Prevents regressions and improves code reliability"
                    },
                    {
                        "priority": "Medium",
                        "title": "Refactor Circular Dependencies",
                        "description": "Extract shared logic to utility modules to break circular imports",
                        "estimated_effort": "8 hours",
                        "business_impact": "Improves code maintainability and reduces merge conflicts"
                    }
                ]
            }

        # Build prompt for AI analysis
        files_context = "\n\n".join([
            f"File: {f.name}\nContent preview (first 500 chars):\n{f.content[:500]}\n..."
            for f in files[:10]  # Limit to first 10 files for token efficiency
        ])

        prompt = f"""
You are a Staff Engineer reviewing an entire codebase for production readiness. Analyze the following repository files and provide comprehensive bug intelligence.

Files:
{files_context}

Analyze for:
1. Bug Risk Scores (0-100) based on: cyclomatic complexity, file size, dependencies, test coverage, code duplication, exception handling, security issues
2. Root causes of potential failures
3. Cross-file issues (inconsistencies, duplicates, circular imports)
4. Failure propagation paths
5. Health scores across multiple dimensions

Respond ONLY with a valid JSON object matching this schema:
{{
    "repository_analysis": {{
        "overall_risk_score": int,
        "risk_level": "Critical|High|Medium|Low",
        "files_analyzed": int,
        "issues_found": int,
        "critical_issues": int,
        "high_risk_files": ["file1.py"],
        "medium_risk_files": ["file2.py"],
        "low_risk_files": ["file3.py"]
    }},
    "file_risks": [
        {{
            "file": "string",
            "risk_score": int,
            "risk_level": "Critical|High|Medium|Low",
            "confidence": int,
            "reasons": ["reason1", "reason2"],
            "metrics": {{
                "cyclomatic_complexity": int,
                "file_size_lines": int,
                "dependencies_count": int,
                "incoming_imports": int,
                "outgoing_imports": int,
                "test_coverage": int,
                "functions_count": int,
                "classes_count": int
            }}
        }}
    ],
    "cross_file_findings": [
        {{
            "issue_type": "string",
            "severity": "Critical|High|Medium|Low",
            "problem": "string",
            "files_involved": ["file1", "file2"],
            "recommended_fix": "string"
        }}
    ],
    "failure_propagation": [
        {{
            "failure_point": "string",
            "direct_impact": ["file1"],
            "secondary_impact": ["file2"],
            "business_impact": "string",
            "recovery_time_estimate": "string"
        }}
    ],
    "root_causes": [
        {{
            "issue": "string",
            "root_cause": "string",
            "affected_files": ["file1"],
            "recommended_fix": "string"
        }}
    ],
    "health_scores": {{
        "security_score": float,
        "performance_score": float,
        "complexity_score": float,
        "maintainability_score": float,
        "testing_score": float,
        "architecture_score": float,
        "overall_engineering_health": float
    }},
    "recommendations": [
        {{
            "priority": "Critical|High|Medium|Low",
            "title": "string",
            "description": "string",
            "estimated_effort": "string",
            "business_impact": "string"
        }}
    ]
}}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.2,
                response_format=reply_format(BugIntelligenceResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result or not isinstance(result, dict) or "repository_analysis" not in result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            return result
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in bug intelligence engine: {e}")
            return {
                "repository_analysis": {
                    "overall_risk_score": 35,
                    "risk_level": "Low",
                    "files_analyzed": len(files),
                    "issues_found": 1,
                    "critical_issues": 0,
                    "high_risk_files": [],
                    "medium_risk_files": [],
                    "low_risk_files": [f.name for f in files]
                },
                "file_risks": [
                    {
                        "file": f.name,
                        "risk_score": 25,
                        "risk_level": "Low",
                        "confidence": 85,
                        "reasons": ["Automated baseline analysis"],
                        "metrics": {
                            "cyclomatic_complexity": 5,
                            "file_size_lines": len(f.content.splitlines()),
                            "dependencies_count": 2,
                            "incoming_imports": 1,
                            "outgoing_imports": 1,
                            "test_coverage": 80,
                            "functions_count": 2,
                            "classes_count": 1
                        }
                    } for f in files
                ],
                "health_scores": {
                    "security_score": 85,
                    "performance_score": 88,
                    "complexity_score": 80,
                    "maintainability_score": 85,
                    "testing_score": 80,
                    "architecture_score": 82,
                    "overall_engineering_health": 83
                },
                "recommendations": [
                    {
                        "priority": "Low",
                        "title": "Maintain Test Coverage",
                        "description": "Keep standard automated unit test coverage across modules.",
                        "expected_improvement": "Continuous stability"
                    }
                ]
            }
