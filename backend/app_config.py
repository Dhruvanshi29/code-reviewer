import os
from functools import lru_cache

from pydantic import BaseModel, Field


class AppSettings(BaseModel):
    app_name: str = "CodeSpectra AI API"
    environment: str = Field(default=os.getenv("APP_ENV", "development"))
    groq_api_key: str = Field(default=os.getenv("GROQ_API_KEY", ""))
    groq_model: str = Field(default=os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile"))
    cors_origins: list[str] = Field(default_factory=lambda: [origin.strip() for origin in os.getenv("CORS_ORIGINS", "https://code-reviewer-iota-neon.vercel.app").split(",") if origin.strip()])
    rate_limit_per_minute: int = Field(default=int(os.getenv("RATE_LIMIT_PER_MINUTE", "120")))

    @property
    def use_mock(self) -> bool:
        return not self.groq_api_key or self.groq_api_key == "mock-key-replace-with-real"


@lru_cache
def get_settings() -> AppSettings:
    return AppSettings()
