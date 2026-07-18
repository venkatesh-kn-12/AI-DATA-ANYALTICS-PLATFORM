import os
from pydantic_settings import BaseSettings

# Explicitly load .env so the key is always available regardless of working directory
try:
    from dotenv import load_dotenv
    load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), '..', '.env'), override=False)
except ImportError:
    pass  # dotenv not required; pydantic_settings handles it via env_file

class Settings(BaseSettings):
    PROJECT_NAME: str = "AI-Powered Data Analytics Platform"
    API_V1_STR: str = "/api/v1"
    SECRET_KEY: str = os.getenv("SECRET_KEY", "supersecretkeychangeinprod1234567890!")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 30  # 30 days
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./platform.db")
    UPLOAD_DIR: str = os.getenv("UPLOAD_DIR", "uploads")
    
    # AI Keys (can also be dynamically provided via UI settings and stored in DB/session)
    OPENAI_API_KEY: str | None = os.getenv("OPENAI_API_KEY", None)
    GEMINI_API_KEY: str | None = os.getenv("GEMINI_API_KEY", None)
    # AIML API — OpenAI-compatible proxy (https://api.aimlapi.com/v1)
    AIMLAPI_KEY: str | None = os.getenv("AIMLAPI_KEY", None)
    AIMLAPI_BASE_URL: str = os.getenv("AIMLAPI_BASE_URL", "https://api.aimlapi.com/v1")

    class Config:
        case_sensitive = True
        env_file = ".env"

settings = Settings()

# Ensure upload directory exists
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
