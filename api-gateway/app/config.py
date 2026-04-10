from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    backend_url: str = "http://localhost:3001"
    database_url: str = "postgresql://blindbench:blindbench_dev@localhost:5432/blindbench"
    redis_url: str = "redis://localhost:6379"
    api_gateway_port: int = 8000
    admin_api_key: str = "admin-dev-key"
    rate_limit_per_minute: int = 60

    model_config = {"env_file": ".env", "extra": "ignore"}


@lru_cache
def get_settings() -> Settings:
    return Settings()
