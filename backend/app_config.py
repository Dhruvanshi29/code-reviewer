import os
from functools import lru_cache
from dotenv import load_dotenv
from pydantic import BaseModel, Field, model_validator

load_dotenv()


class AppSettings(BaseModel):
    app_name: str = "CodeSpectra AI API"
    environment: str = Field(default=os.getenv("APP_ENV", "development"))
    groq_api_key: str = Field(default=os.getenv("NVIDIA_API_KEY") or os.getenv("LLM_API_KEY") or os.getenv("GROQ_API_KEY", ""))
    groq_model: str = Field(default=os.getenv("NVIDIA_MODEL") or os.getenv("LLM_MODEL") or os.getenv("GROQ_MODEL", "nvidia/nemotron-3.5-lightning-30b-a3b"))
    llm_base_url: str = Field(default=os.getenv("NVIDIA_BASE_URL") or os.getenv("LLM_BASE_URL", "https://integrate.api.nvidia.com/v1"))
    cors_origins: list[str] = Field(default_factory=lambda: [origin.strip() for origin in os.getenv("CORS_ORIGINS", "https://code-reviewer-iota-neon.vercel.app").split(",") if origin.strip()])
    rate_limit_per_minute: int = Field(default=int(os.getenv("RATE_LIMIT_PER_MINUTE", "120")))

    @model_validator(mode="after")
    def _validate_production(self):
        # allow_credentials=True with allow_origins=["*"] is unsafe and rejected
        # by browsers anyway; block it explicitly in production.
        if self.environment == "production":
            if "*" in self.cors_origins:
                raise ValueError("CORS_ORIGINS must not contain '*' in production.")
            if not self.cors_origins:
                raise ValueError("CORS_ORIGINS must be set in production.")
        if self.rate_limit_per_minute < 1:
            raise ValueError("RATE_LIMIT_PER_MINUTE must be >= 1.")
        return self

    @property
    def use_mock(self) -> bool:
        mock_env = os.getenv("USE_MOCK")
        if mock_env is not None:
            return mock_env.lower() in ("true", "1", "yes")
        return not self.groq_api_key or self.groq_api_key == "mock-key-replace-with-real"


@lru_cache
def get_settings() -> AppSettings:
    return AppSettings()