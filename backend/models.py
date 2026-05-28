from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any


class FileEntry(BaseModel):
    name: str
    content: str


class ReviewRequest(BaseModel):
    code: str = Field(..., description="The main source code to review")
    language: str = Field(default="auto", description="Programming language")
    files: Optional[List[FileEntry]] = Field(default=[], description="Additional context files")
    custom_instructions: Optional[str] = Field(default="", description="User custom rules")


class DetectLanguageRequest(BaseModel):
    code: str = Field(..., description="The source code to detect language from")


class ApplyFixRequest(BaseModel):
    code: str = Field(..., description="The original source code")
    issue: dict = Field(..., description="The issue object to fix")


class ScoreBreakdown(BaseModel):
    bugs: float = Field(..., ge=0, le=10)
    security: float = Field(..., ge=0, le=10)
    performance: float = Field(..., ge=0, le=10)
    style: float = Field(..., ge=0, le=10)
    best_practices: float = Field(..., ge=0, le=10)


class CodeIssue(BaseModel):
    line: int
    category: str
    severity: str  # "High", "Medium", "Low"
    problem: str
    suggestion: str


class ReviewResponse(BaseModel):
    overall_score: float = Field(..., ge=0, le=10)
    language: str
    summary: str
    scores: ScoreBreakdown
    issues: List[CodeIssue]


class DetectLanguageResponse(BaseModel):
    language: str


class ApplyFixResponse(BaseModel):
    fixed_code: str


class ChatMessage(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    message: str
    code: str
    issues: List[Dict[str, Any]]
    chat_history: List[ChatMessage]
