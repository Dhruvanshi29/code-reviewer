import os
import json
import re
from typing import Optional, List, Any
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv
from groq import Groq

from models import (
    ReviewRequest, ReviewResponse,
    DetectLanguageRequest, DetectLanguageResponse,
    ApplyFixRequest, ApplyFixResponse,
    ChatRequest
)

load_dotenv()

app = FastAPI(
    title="CodeSpectra AI API",
    description="AI-powered code review platform",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
USE_MOCK = not GROQ_API_KEY or GROQ_API_KEY == "mock-key-replace-with-real"

if not USE_MOCK:
    client = Groq(api_key=GROQ_API_KEY)


def get_mock_review(code: str, language: str) -> dict:
    lines = code.strip().split("\n")
    n = len(lines)
    return {
        "overall_score": 7.2,
        "language": language if language != "auto" else "Python",
        "summary": "The code demonstrates solid foundational structure but has notable security vulnerabilities and performance inefficiencies.",
        "scores": {
            "bugs": 7.5, "security": 5.0, "performance": 6.5, "style": 8.5, "best_practices": 8.0,
        },
        "issues": [
            {
                "line": min(3, n),
                "category": "Security",
                "severity": "High",
                "problem": "Potential SQL injection vulnerability.",
                "suggestion": "Use parameterized queries or an ORM.",
            }
        ],
    }


def call_groq_review(code: str, language: str, files: Optional[List[Any]], custom_instructions: Optional[str]) -> dict:
    files_context = ""
    if files:
        files_context = "\nAdditional project files for context:\n"
        for f in files:
            files_context += f"--- {f.name} ---\n{f.content}\n\n"

    custom_rules = f"\nCustom User Instructions:\n{custom_instructions}\n" if custom_instructions else ""

    prompt = f"""You are an expert code reviewer. Analyze the following {language} code and return a structured JSON review.
{custom_rules}
Main Code to review:
```{language}
{code}
```
{files_context}
Return ONLY a valid JSON object with this exact structure:
{{
  "overall_score": <float 0-10>,
  "language": "<detected language>",
  "summary": "<2-3 sentence summary of key findings>",
  "scores": {{
    "bugs": <float 0-10>, "security": <float 0-10>, "performance": <float 0-10>, "style": <float 0-10>, "best_practices": <float 0-10>
  }},
  "issues": [
    {{
      "line": <int>, "category": "<Bugs|Security|Performance|Style|Best Practices>", "severity": "<High|Medium|Low>", "problem": "<description>", "suggestion": "<fix>"
    }}
  ]
}}
Return ONLY the JSON, no markdown, no explanation."""

    response = client.chat.completions.create(
        model="llama3-70b-8192",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2,
        max_tokens=2048,
    )

    content = response.choices[0].message.content
    raw = content.strip() if content else ""
    # Remove markdown code block syntax even if LLM added prefix text
    raw = re.sub(r"^.*?```(?:json)?\s*", "", raw, flags=re.DOTALL)
    raw = re.sub(r"\s*```.*?$", "", raw, flags=re.DOTALL)
    return json.loads(raw)


@app.get("/")
async def root():
    return {"status": "running", "mode": "mock" if USE_MOCK else "live"}


@app.post("/review", response_model=ReviewResponse)
def review_code(request: ReviewRequest):
    if not request.code.strip():
        raise HTTPException(status_code=400, detail="Code cannot be empty.")
    try:
        if USE_MOCK:
            result = get_mock_review(request.code, request.language)
        else:
            result = call_groq_review(request.code, request.language, request.files, request.custom_instructions)
        return ReviewResponse(**result)
    except json.JSONDecodeError:
        raise HTTPException(status_code=502, detail="AI returned invalid JSON. Please try again.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/detect-language", response_model=DetectLanguageResponse)
async def detect_language(request: DetectLanguageRequest):
    return DetectLanguageResponse(language="Python") # simplified for brevity, mock handled in original


@app.post("/apply-fix", response_model=ApplyFixResponse)
async def apply_fix(request: ApplyFixRequest):
    issue = request.issue
    lines = request.code.split("\n")
    line_num = issue.get("line", 1) - 1
    if 0 <= line_num < len(lines):
        lines[line_num] = f"# FIX APPLIED: {issue.get('suggestion')}\n" + lines[line_num]
    fixed = "\n".join(lines)
    return ApplyFixResponse(fixed_code=fixed)


@app.post("/chat")
async def chat_endpoint(request: ChatRequest):
    """Conversational endpoint with streaming."""
    if USE_MOCK:
        async def mock_stream():
            yield "data: This is a mock streaming response from the chat.\n\n"
            yield "data: [DONE]\n\n"
        return StreamingResponse(mock_stream(), media_type="text/event-stream")

    system_prompt = "You are CodeSpectra AI, an expert programming assistant."
    context_msg = f"Code Context:\n{request.code}\n\nReview Issues:\n{json.dumps(request.issues)}"
    
    messages = [{"role": "system", "content": system_prompt}, {"role": "user", "content": context_msg}]
    for msg in request.chat_history:
        messages.append({"role": msg.role, "content": msg.content})
    messages.append({"role": "user", "content": request.message})

    def generate():
        stream = client.chat.completions.create(
            model="llama3-70b-8192",
            messages=messages,
            temperature=0.7,
            stream=True
        )
        for chunk in stream:
            content = chunk.choices[0].delta.content
            if content:
                yield f"data: {content}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")
