import os
from pathlib import Path
from typing import Literal
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parent.parent / ".env",
        case_sensitive=True, extra="ignore",
    )
    PROJECT_NAME: str = "AI-Powered Data Analytics Platform"
    API_V1_STR: str = "/api/v1"
    SECRET_KEY: str = Field(min_length=32)
    ALGORITHM: Literal["HS256"] = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=60, ge=5, le=1440)
    DATABASE_URL: str = "sqlite:///./platform.db"
    UPLOAD_DIR: str = "uploads"
    CORS_ORIGINS: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    MAX_UPLOAD_BYTES: int = Field(default=50 * 1024 * 1024, gt=0)
    PROVIDER_ENCRYPTION_KEY: str | None = None
    ALLOW_SHARED_PROVIDER_KEYS: bool = False
    OPENAI_API_KEY: str | None = None
    GEMINI_API_KEY: str | None = None
    AIMLAPI_KEY: str | None = None

    @field_validator("SECRET_KEY")
    @classmethod
    def reject_previous_default(cls, value):
        if value.startswith("supersecretkeychangeinprod") or not value.strip():
            raise ValueError("Generate a new random SECRET_KEY")
        return value

    @field_validator("CORS_ORIGINS")
    @classmethod
    def reject_wildcard(cls, value):
        if "*" in value:
            raise ValueError("Specify explicit frontend origins")
        return value

settings = Settings()
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
