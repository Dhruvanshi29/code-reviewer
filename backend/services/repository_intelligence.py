import json
import re
from typing import List
from models import FileEntry, RepositoryIntelligenceResponse
from services.groq_config import DEFAULT_GROQ_MODEL, reply_format

def call_groq_repo_intelligence(files: List[FileEntry], client) -> dict:
    files_context = ""
    for f in files[:50]: # Limit to avoid massive context
        # Provide snippets or full files if small
        content_snippet = f.content[:2000] 
        files_context += f"--- {f.name} ---\n{content_snippet}\n\n"

    prompt = f"""You are an expert AI Software Architect. Analyze the following repository files and provide a comprehensive Repository Intelligence report.

Repository Files:
{files_context}

Return ONLY a valid JSON object with this exact structure:
{{
  "project_type": "<e.g., E-Commerce Platform, SaaS, Blog>",
  "frontend": "<e.g., React, Vue, None>",
  "backend": "<e.g., FastAPI, Express, None>",
  "database": "<e.g., PostgreSQL, MongoDB, None>",
  "authentication": "<e.g., JWT, OAuth, None>",
  "apis": ["<API 1>", "<API 2>"],
  "dependencies": ["<dep 1>", "<dep 2>"],
  "risk_areas": ["<Risk 1>", "<Risk 2>"]
}}
Return ONLY the JSON, no markdown, no explanation."""

    response = client.chat.completions.create(
        model=DEFAULT_GROQ_MODEL,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2,
        response_format=reply_format(RepositoryIntelligenceResponse),
        max_tokens=2048,
    )

    content = response.choices[0].message.content
    raw = content.strip() if content else ""
    raw = re.sub(r"^.*?```(?:json)?\s*", "", raw, flags=re.DOTALL)
    raw = re.sub(r"\s*```.*?$", "", raw, flags=re.DOTALL)
    
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {
            "project_type": "Unknown",
            "frontend": "Unknown",
            "backend": "Unknown",
            "database": "Unknown",
            "authentication": "Unknown",
            "apis": [],
            "dependencies": [],
            "risk_areas": ["Failed to parse AI response"]
        }

def get_mock_repo_intelligence() -> dict:
    return {
        "project_type": "AI Engineering Copilot",
        "frontend": "React",
        "backend": "FastAPI",
        "database": "PostgreSQL",
        "authentication": "Supabase",
        "apis": ["CodeSpectra API"],
        "dependencies": ["FastAPI", "React", "TailwindCSS"],
        "risk_areas": ["High complexity in orchestrator", "LLM Rate Limits"]
    }

def analyze_repository(files: List[FileEntry], use_mock: bool, client=None) -> dict:
    if use_mock or not client:
        return get_mock_repo_intelligence()
    return call_groq_repo_intelligence(files, client)
