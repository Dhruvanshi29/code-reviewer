import json

from models import ArchitectureAnalysisResponse, ArchitectureRoadmapResponse
from services.groq_config import DEFAULT_GROQ_MODEL, LLMUnavailableError, extract_json_payload, reply_format
from services.repo_context import repository_context

def get_mock_architecture_analysis() -> dict:
    return {
        "weakest_modules": ["auth_service", "database_connector"],
        "tightly_coupled_files": ["services/payment.py", "models/user.py"],
        "scalability_risks": ["Single point of failure in database_connector", "Synchronous external API calls"],
        "maintainability_analysis": "The codebase is generally well structured, but the authentication layer lacks separation of concerns.",
        "recommendations": ["Implement caching layer using Redis", "Decouple payment processor from user model"]
    }

def get_mock_architecture_roadmap() -> dict:
    return {
        "future_plan": "Transition to a microservices-oriented architecture using event-driven communication to handle increased scale.",
        "refactoring_roadmap": [
            {"month": "Month 1", "goal": "Decouple authentication logic"},
            {"month": "Month 2", "goal": "Extract payment processing into isolated service"}
        ],
        "scalability_roadmap": [
            {"month": "Month 3", "goal": "Introduce Redis caching layer"},
            {"month": "Month 4", "goal": "Implement database read replicas"}
        ],
        "engineering_roadmap": [
            {"month": "Month 5", "goal": "Increase test coverage to 85%"},
            {"month": "Month 6", "goal": "Automate deployment pipelines"}
        ]
    }

def analyze_architecture(files: list, intelligence: dict, use_mock: bool, client=None) -> dict:
    if use_mock or not client:
        return get_mock_architecture_analysis()
    
    # Real LLM call for architecture analysis
    prompt = f"""You are an AI Software Architect.
Analyze the following repository and generate an architecture analysis. Refer only to files and modules that appear below.

Intelligence: {json.dumps(intelligence)}

{repository_context(files)}

Return ONLY a valid JSON object:
{{
  "weakest_modules": ["module1", "module2"],
  "tightly_coupled_files": ["file1", "file2"],
  "scalability_risks": ["risk1", "risk2"],
  "maintainability_analysis": "...",
  "recommendations": ["rec1", "rec2"]
}}
"""
    response = client.chat.completions.create(
        model=DEFAULT_GROQ_MODEL,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2,
        response_format=reply_format(ArchitectureAnalysisResponse),
    )
    content = response.choices[0].message.content or "{}"
    result = extract_json_payload(content)
    if not result:
        raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
    return result

def generate_roadmap(files: list, intelligence: dict, use_mock: bool, client=None) -> dict:
    if use_mock or not client:
        return get_mock_architecture_roadmap()
    
    # Real LLM call for roadmap generation
    prompt = f"""You are an AI Tech Lead.
Create a strategic 6-month engineering roadmap for the repository below.

Intelligence: {json.dumps(intelligence)}

{repository_context(files)}

Return ONLY a valid JSON object:
{{
  "future_plan": "...",
  "refactoring_roadmap": [{{"month": "Month 1", "goal": "..."}}],
  "scalability_roadmap": [{{"month": "Month 3", "goal": "..."}}],
  "engineering_roadmap": [{{"month": "Month 5", "goal": "..."}}]
}}
"""
    response = client.chat.completions.create(
        model=DEFAULT_GROQ_MODEL,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2,
        response_format=reply_format(ArchitectureRoadmapResponse),
    )
    content = response.choices[0].message.content or "{}"
    result = extract_json_payload(content)
    if not result:
        raise LLMUnavailableError("The AI sent back an answer we could not read. Please try again.")
    return result
