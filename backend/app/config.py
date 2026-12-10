from __future__ import annotations

from functools import lru_cache

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict
from typing_extensions import Annotated


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Next-Gen Job Aggregator"
    env: str = "dev"
    log_level: str = "INFO"

    database_url: str = "postgresql+asyncpg://jobs:jobs@localhost:5432/jobs"
    redis_url: str = "redis://localhost:6379/0"

    jwt_secret: str = "change-me-in-prod-please-32-bytes-min"
    access_ttl_seconds: int = 900
    refresh_ttl_days: int = 30

    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:3000"]
    )

    # collectors
    enabled_sources: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["demo", "habr", "telegram", "hh", "devkg", "geekjob", "trudvsem"]
    )
    collect_interval_minutes: int = 20
    collect_limit: int = 200
    telegram_channels: Annotated[list[str], NoDecode] = Field(default_factory=list)
    tg_api_id: int | None = None
    tg_api_hash: str | None = None
    hh_access_token: str | None = None
    hh_contact_email: str = "jobagg.dev@gmail.com"
    habr_detail_limit: int = 30
    demo_fixture_path: str = "app/collectors/fixtures/demo_vacancies.json"
    circuit_breaker_threshold: int = 3
    circuit_breaker_cooldown_minutes: int = 30

    # LLM
    anthropic_api_key: str | None = None
    llm_model: str = "claude-haiku-5-5"
    llm_daily_budget_usd: float = 2.0
    llm_max_per_run: int = 50

    # Telegram bot
    telegram_bot_token: str | None = None
    telegram_bot_username: str = "nextgen_jobs_bot"
    # public HTTPS origin of the web app; the Telegram Mini App lives at {webapp_url}/tg
    webapp_url: str | None = None
    tg_init_data_ttl_seconds: int = 86400

    # rate limiting / proxies
    rate_limit_enabled: bool = True
    real_ip_header: str | None = None  # e.g. "cf-connecting-ip" behind a Cloudflare tunnel

    # outgoing mail (password reset). smtp(s)://user:pass@host:port — empty = links are only logged
    smtp_url: str | None = None
    mail_from: str = "JobRadar <noreply@localhost>"
    public_url: str = "http://localhost:3000"  # used in e-mail links
    # new accounts must confirm their e-mail before they can sign in
    email_verification_required: bool = True
    # name shown in authenticator apps for 2FA
    totp_issuer: str = "JobRadar"

    # error monitoring
    sentry_dsn: str | None = None

    # dedup thresholds
    dedup_title_similarity: float = 0.55
    dedup_text_similarity: float = 0.35

    # ghost detector
    ghost_min_reposts: int = 4
    ghost_min_days: int = 45

    @field_validator("cors_origins", "enabled_sources", "telegram_channels", mode="before")
    @classmethod
    def _split_csv(cls, v):
        if isinstance(v, str):
            return [x.strip() for x in v.split(",") if x.strip()]
        return v

    # serverless hosting (Vercel): every instance lives briefly, so no connection pool is kept
    db_null_pool: bool = False
    # Neon/Vercel also provide a direct (non-PgBouncer) URL; asyncpg's prepared statements need it
    database_url_unpooled: str | None = None

    @model_validator(mode="after")
    def _prefer_unpooled(self):
        if self.database_url_unpooled:
            self.database_url = self._asyncpg_url(self.database_url_unpooled)
        return self

    @field_validator("database_url", mode="before")
    @classmethod
    def _asyncpg_url(cls, v):
        """Accept a plain provider URL (postgres://…?sslmode=require, as Neon/Vercel give it)."""
        if not isinstance(v, str):
            return v
        if v.startswith("postgres://"):
            v = "postgresql://" + v[len("postgres://"):]
        if v.startswith("postgresql://"):
            v = "postgresql+asyncpg://" + v[len("postgresql://"):]
        if "+asyncpg" in v and "?" in v:
            base, query = v.split("?", 1)
            params = []
            for p in query.split("&"):
                k, _, val = p.partition("=")
                if k == "sslmode":
                    params.append(f"ssl={val}")
                elif k != "channel_binding":  # libpq-only option, asyncpg rejects it
                    params.append(p)
            v = base + ("?" + "&".join(params) if params else "")
        return v

    @property
    def sync_database_url(self) -> str:
        return self.database_url.replace("+asyncpg", "+psycopg").replace("ssl=", "sslmode=")


@lru_cache
def get_settings() -> Settings:
    return Settings()
