from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

TlsMode = Literal["starttls", "tls"]


class EmailSettingsError(ValueError):
    def __init__(self, missing: list[str]) -> None:
        self.missing = missing
        super().__init__(
            "The email channel is enabled but these settings are missing or empty: "
            + ", ".join(missing)
        )


@dataclass(frozen=True, slots=True)
class SesSmtpConfig:
    host: str
    port: int
    tls_mode: TlsMode
    username: SecretStr
    password: SecretStr
    timeout_seconds: float


@dataclass(frozen=True, slots=True)
class EmailChannelConfig:
    smtp: SesSmtpConfig
    sender: str
    allowed_recipients: frozenset[str]
    min_interval_seconds: float
    public_base_url: str


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="NOTIF_", extra="ignore", env_ignore_empty=True)

    env: Literal["prod", "dev", "test"] = "prod"
    log_level: str = "INFO"
    mongo_url: SecretStr
    mongo_db: str = "notifications"
    redis_auth_url: str
    amqp_url: SecretStr
    jwks_url: str = "http://identity:8000/.well-known/jwks.json"
    jwt_issuer: str = "musicbox-identity"
    jwt_audience: str = "musicbox"

    consumers_enabled: bool = True
    consumer_prefetch: int = Field(10, ge=1)
    processed_event_ttl_days: int = Field(30, ge=1)

    email_enabled: bool = False
    ses_region: str = ""
    ses_smtp_host: str = ""
    ses_smtp_port: int = Field(587, ge=1, le=65535)
    ses_smtp_tls_mode: TlsMode = "starttls"
    ses_smtp_username: SecretStr | None = None
    ses_smtp_password: SecretStr | None = None
    ses_smtp_timeout_seconds: float = Field(10.0, gt=0)
    email_from: str = ""
    email_allowed_recipients: str = ""
    email_min_interval_seconds: float = Field(1.0, ge=0)
    email_job_ttl_days: int = Field(30, ge=1)
    public_base_url: str = "http://localhost:8080"

    def email_channel(self) -> EmailChannelConfig | None:
        if not self.email_enabled:
            return None
        allowed = allowed_recipients(self.email_allowed_recipients)
        required = {
            "NOTIF_SES_REGION": self.ses_region.strip(),
            "NOTIF_SES_SMTP_USERNAME": _secret(self.ses_smtp_username),
            "NOTIF_SES_SMTP_PASSWORD": _secret(self.ses_smtp_password),
            "NOTIF_EMAIL_FROM": self.email_from.strip(),
            "NOTIF_EMAIL_ALLOWED_RECIPIENTS": ",".join(sorted(allowed)),
            "NOTIF_PUBLIC_BASE_URL": self.public_base_url.strip(),
        }
        missing = [name for name, value in required.items() if not value]
        if missing:
            raise EmailSettingsError(missing)
        region = self.ses_region.strip()
        return EmailChannelConfig(
            smtp=SesSmtpConfig(
                host=self.ses_smtp_host.strip() or ses_smtp_endpoint(region),
                port=self.ses_smtp_port,
                tls_mode=self.ses_smtp_tls_mode,
                username=SecretStr(required["NOTIF_SES_SMTP_USERNAME"]),
                password=SecretStr(required["NOTIF_SES_SMTP_PASSWORD"]),
                timeout_seconds=self.ses_smtp_timeout_seconds,
            ),
            sender=self.email_from.strip(),
            allowed_recipients=allowed,
            min_interval_seconds=self.email_min_interval_seconds,
            public_base_url=self.public_base_url.strip().rstrip("/"),
        )


def ses_smtp_endpoint(region: str) -> str:
    return f"email-smtp.{region}.amazonaws.com"


def allowed_recipients(raw: str) -> frozenset[str]:
    return frozenset(item.strip().casefold() for item in raw.split(",") if item.strip())


def _secret(value: SecretStr | None) -> str:
    return "" if value is None else value.get_secret_value().strip()
