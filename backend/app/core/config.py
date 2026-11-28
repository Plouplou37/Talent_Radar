"""Settings, read from the environment and from backend/.env.

Every variable is described in .env.template, at the root of the repository.
"""

from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Talent Radar"
    debug: bool = False
    # Interactive API docs (/docs). On by default: this is a demo.
    docs_enabled: bool = True

    # Database. DATABASE_URL wins; else PostgreSQL when POSTGRES_HOST is set
    # (docker compose); else a SQLite file next to the backend (run by hand).
    database_url: str = ""
    postgres_host: str = ""
    postgres_port: int = 5432
    postgres_user: str = "talent_radar"
    postgres_password: SecretStr = SecretStr("talent_radar")
    postgres_db: str = "talent_radar"

    # The demo data set is loaded at startup when the database is empty.
    seed_on_start: bool = True

    # Match footage.
    upload_dir: str = "uploads"
    max_upload_mb: int = 500
    allowed_video_extensions: list[str] = ["mp4", "mov", "webm", "mkv", "avi", "m4v"]

    # The analysis shows its stages one after the other: seconds spent on each.
    # 0 runs it at once (tests, seeding).
    analysis_stage_seconds: float = 1.8

    # Payments: with a Mollie key, the package is paid on Mollie's checkout;
    # without one, on the demo checkout page of the application.
    mollie_api_key: SecretStr | None = None

    # The AI scout (services/ai_scout.py): a recruiter describes a player in
    # plain words, OpenAI turns it into filters and ranks the cards found.
    # Without a key, the AI scout says it is not set up.
    openai_api_key: SecretStr | None = None
    openai_model: str = "gpt-5.4-mini"
    ai_timeout_seconds: float = 45

    # The interface by hand (Vite) and in Docker (the proxy).
    cors_origins: list[str] = ["http://localhost:5273", "http://localhost:8090"]

    @property
    def sqlalchemy_database_url(self) -> str:
        if self.database_url:
            return self.database_url
        if self.postgres_host:
            password = self.postgres_password.get_secret_value()
            return (
                f"postgresql+psycopg://{self.postgres_user}:{password}"
                f"@{self.postgres_host}:{self.postgres_port}/{self.postgres_db}"
            )
        return "sqlite:///./talent_radar.db"

    @property
    def upload_path(self) -> Path:
        path = Path(self.upload_dir)
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def max_upload_size(self) -> int:
        return self.max_upload_mb * 1024 * 1024


settings = Settings()
