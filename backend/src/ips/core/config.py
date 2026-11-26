from functools import lru_cache
from importlib.metadata import version
from pathlib import Path
from typing import Annotated, Literal

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict
from sqlalchemy import URL


def find_backend_root() -> Path:
  for directory in Path(__file__).resolve().parents:
    if (directory / "pyproject.toml").is_file():
      return directory
  raise RuntimeError(f"No pyproject.toml found above {__file__}")


BACKEND_ROOT = find_backend_root()
APP_VERSION = version("ips")

LogLevel = Literal["DEBUG", "INFO", "WARNING", "ERROR"]
LogFormat = Literal["console", "json"]


class Settings(BaseSettings):
  # Real environment variables win over .env.
  model_config = SettingsConfigDict(
    env_file=BACKEND_ROOT / ".env",
    extra="ignore",
  )

  postgres_user: str
  postgres_password: SecretStr
  postgres_db: str
  postgres_host: str
  postgres_port: int
  log_level: LogLevel
  log_format: LogFormat
  export_openapi: bool
  cors_origins: Annotated[list[str], NoDecode]
  mqtt_broker_host: str = "mqtt"
  mqtt_broker_port: int = 1883
  mqtt_username: str
  mqtt_password: SecretStr

  @field_validator("log_level", mode="before")
  @classmethod
  def normalize_log_level(cls, value: object) -> object:
    return value.upper() if isinstance(value, str) else value

  @field_validator("cors_origins", mode="before")
  @classmethod
  def split_cors_origins(cls, value: object) -> object:
    if isinstance(value, str):
      origins = [origin.strip() for origin in value.split(",") if origin.strip()]
      if not origins:
        raise ValueError("CORS_ORIGINS must list at least one origin")
      return origins
    return value

  @property
  def database_url(self) -> URL:
    return URL.create(
      "postgresql+asyncpg",
      username=self.postgres_user,
      password=self.postgres_password.get_secret_value(),
      host=self.postgres_host,
      port=self.postgres_port,
      database=self.postgres_db,
    )


@lru_cache
def get_settings() -> Settings:
  return Settings()  # pyright: ignore[reportCallIssue]
