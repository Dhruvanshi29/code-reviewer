from models import TrendAnalysisResponse
import json
from typing import List, Dict, Any

from services.groq_config import DEFAULT_GROQ_MODEL, USE_MOCK, LLMUnavailableError, client, extract_json_payload, reply_format



class TrendAnalyzer:
    @staticmethod
    def analyze_trends(scan_history: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Analyze historical scan data to identify trends in repository health.
        """
        if USE_MOCK or not scan_history:
            return {
                "trend_summary": {
                    "overall_improvement": "Improving",
                    "risk_score_change": -15,
                    "health_score_change": 8.2,
                    "issue_reduction": 23,
                    "time_period": "Last 30 days"
                },
                "health_trends": [
                    {"metric": "security_score", "current": 7.5, "previous": 6.2, "change": "+21%", "trend": "improving"},
                    {"metric": "complexity_score", "current": 5.8, "previous": 6.5, "change": "-11%", "trend": "improving"},
                    {"metric": "testing_score", "current": 4.2, "previous": 3.1, "change": "+35%", "trend": "improving"},
                    {"metric": "maintainability_score", "current": 6.8, "previous": 6.1, "change": "+11%", "trend": "improving"}
                ],
                "risk_distribution": {
                    "critical_issues": {"current": 2, "previous": 5, "change": "-60%"},
                    "high_issues": {"current": 8, "previous": 12, "change": "-33%"},
                    "medium_issues": {"current": 15, "previous": 18, "change": "-17%"},
                    "low_issues": {"current": 25, "previous": 22, "change": "+14%"}
                },
                "improvement_areas": [
                    "Security vulnerabilities reduced by 60%",
                    "Test coverage increased by 35%",
                    "Code complexity decreased in 3 files",
                    "Circular dependencies eliminated"
                ],
                "regression_areas": [
                    "New high-risk file added: analytics_service.py",
                    "Test coverage decreased in payment_service.py"
                ],
                "predictions": {
                    "next_scan_risk_score": 58,
                    "expected_health_score": 7.2,
                    "time_to_critical": "45 days",
                    "recommendations": [
                        "Focus on analytics_service.py to prevent critical issues",
                        "Increase test coverage for payment_service.py"
                    ]
                }
            }

        history_context = json.dumps(scan_history[-10:], indent=2)

        prompt = f"""
You are an expert software health analyst. Analyze the historical scan data and identify trends.

Historical Data (last 10 scans):
{history_context}

Analyze:
1. Overall improvement/regression trends
2. Health score changes over time
3. Risk distribution changes
4. Specific improvement areas
5. Regression areas to watch
6. Predictions for next scan

Respond ONLY with a valid JSON object matching this schema:
{{
    "trend_summary": {{
        "overall_improvement": "Improving|Regressing|Stable",
        "risk_score_change": int,
        "health_score_change": float,
        "issue_reduction": int,
        "time_period": "string"
    }},
    "health_trends": [
        {{
            "metric": "string",
            "current": float,
            "previous": float,
            "change": "string",
            "trend": "improving|regressing|stable"
        }}
    ],
    "risk_distribution": {{
        "critical_issues": {{"current": int, "previous": int, "change": "string"}},
        "high_issues": {{"current": int, "previous": int, "change": "string"}},
        "medium_issues": {{"current": int, "previous": int, "change": "string"}},
        "low_issues": {{"current": int, "previous": int, "change": "string"}}
    }},
    "improvement_areas": ["string"],
    "regression_areas": ["string"],
    "predictions": {{
        "next_scan_risk_score": int,
        "expected_health_score": float,
        "time_to_critical": "string",
        "recommendations": ["string"]
    }}
}}
"""
        try:
            response = client.chat.completions.create(
                model=DEFAULT_GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.2,
                response_format=reply_format(TrendAnalysisResponse),
            )
            content = response.choices[0].message.content or "{}"
            result = extract_json_payload(content)
            if not result:
                raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
            return result
        except LLMUnavailableError:
            raise
        except Exception as e:
            print(f"Error in trend analyzer: {e}")
            return {
                "trend_summary": {
                    "overall_improvement": "Stable",
                    "risk_score_change": 0,
                    "health_score_change": 0.0,
                    "issue_reduction": 0,
                    "time_period": "Current Scan"
                },
                "health_trends": [],
                "risk_distribution": {
                    "critical_issues": {"current": 0, "previous": 0, "change": "0%"},
                    "high_issues": {"current": 0, "previous": 0, "change": "0%"},
                    "medium_issues": {"current": 0, "previous": 0, "change": "0%"},
                    "low_issues": {"current": 0, "previous": 0, "change": "0%"}
                },
                "improvement_areas": [],
                "regression_areas": [],
                "predictions": {
                    "next_scan_risk_score": 0,
                    "expected_health_score": 10.0,
                    "time_to_critical": "N/A",
                    "recommendations": []
                }
            }
