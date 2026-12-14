"""Runtime settings, read from the environment (and an optional .env file)."""

from __future__ import annotations

import logging
import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[2]
SHARED_DIR = ROOT / "shared"
DATA_DIR = ROOT / "data"
ML_DIR = ROOT / "app" / "ml"

load_dotenv(ROOT / ".env")
log = logging.getLogger("finshield")

_DEV_DEFAULTS = {
    "FINSHELD_JWT_SECRET": "dev-only-jwt-secret-change-me",
    "FINSHELD_AUDIT_KEY": "dev-only-audit-key-change-me",
    "FINSHELD_HASH_PEPPER": "dev-only-pepper",
}


def _env(name: str) -> str:
    value = os.getenv(name)
    if value:
        return value
    log.warning("%s not set: using a development default. Set it in .env for any real deployment.", name)
    return _DEV_DEFAULTS[name]


def _origins() -> list[str]:
    raw = os.getenv(
        "FINSHELD_CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
    )
    return [o.strip().rstrip("/") for o in raw.split(",") if o.strip()]


@dataclass(frozen=True)
class Settings:
    jwt_secret: str = field(default_factory=lambda: _env("FINSHELD_JWT_SECRET"))
    audit_key: str = field(default_factory=lambda: _env("FINSHELD_AUDIT_KEY"))
    hash_pepper: str = field(default_factory=lambda: _env("FINSHELD_HASH_PEPPER"))
    db_url: str = field(default_factory=lambda: os.getenv("FINSHELD_DB_URL", f"sqlite:///{ROOT / 'finshield.db'}"))
    cors_origins: list[str] = field(default_factory=_origins)
    rate_limit: str = field(default_factory=lambda: os.getenv("FINSHELD_RATE_LIMIT", "60/minute"))
    token_minutes: int = field(default_factory=lambda: int(os.getenv("FINSHELD_TOKEN_MINUTES", "720")))
    check_ttl_seconds: int = 600


settings = Settings()
