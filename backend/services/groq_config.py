import os
import json
import re
from typing import Any, Dict, Optional

# Supports standard Groq models, Nvidia NIM models (e.g. nvidia/nemotron-3.5-lightning-30b-a3b), or custom LLMs
DEFAULT_LLM_MODEL = (
    os.getenv("NVIDIA_MODEL")
    or os.getenv("LLM_MODEL")
    or os.getenv("GROQ_MODEL", "nvidia/nemotron-3.5-lightning-30b-a3b")
)
DEFAULT_GROQ_MODEL = DEFAULT_LLM_MODEL

LLM_BASE_URL = (
    os.getenv("NVIDIA_BASE_URL")
    or os.getenv("LLM_BASE_URL")
    or os.getenv("GROQ_BASE_URL")
    or "https://integrate.api.nvidia.com/v1"
)

LLM_API_KEY = (
    os.getenv("NVIDIA_API_KEY")
    or os.getenv("LLM_API_KEY")
    or os.getenv("GROQ_API_KEY", "")
)


def get_llm_client():
    """
    Returns an OpenAI or Groq client compatible with Nvidia NIM, Groq, or custom endpoints.
    """
    try:
        from openai import OpenAI
        return OpenAI(
            base_url=LLM_BASE_URL,
            api_key=LLM_API_KEY or "mock-key",
        )
    except Exception:
        from groq import Groq
        return Groq(api_key=LLM_API_KEY or "mock-key")


client = get_llm_client()


def extract_json_payload(content: Optional[str]) -> Dict[str, Any]:
    """
    Safely extract JSON from model responses, handling markdown code fences,
    trailing text, or reasoning prefixes.
    """
    if not content:
        return {}
    
    text = str(content).strip()
    
    # Check for markdown code blocks
    if "```json" in text:
        match = re.search(r"```json\s*(.*?)\s*```", text, re.DOTALL)
        if match:
            text = match.group(1).strip()
    elif "```" in text:
        match = re.search(r"```\s*(.*?)\s*```", text, re.DOTALL)
        if match:
            text = match.group(1).strip()
            
    try:
        return json.loads(text)
    except Exception:
        # Fallback regex search for outer JSON object
        match = re.search(r"(\{.*\})", text, re.DOTALL)
        if match:
            try:
                return json.loads(match.group(1))
            except Exception:
                pass
        return {}