"""JWT demo auth, peppered SHA-256 identifiers and the rate limiter."""

from __future__ import annotations

import hashlib
import re
from datetime import UTC, datetime, timedelta
from typing import Literal

import jwt
from slowapi import Limiter
from slowapi.util import get_remote_address

from .config import settings

Role = Literal["user", "guardian", "analyst"]
ALGORITHM = "HS256"

limiter = Limiter(key_func=get_remote_address, default_limits=[])


def normalise_id(raw: str) -> str:
    return raw.strip().lower()


def extract_phone(raw: str) -> str | None:
    """Pulls a 10-digit Indian mobile number out of a phone or a UPI id like 9876500021@upi."""
    digits = re.sub(r"\D", "", raw.split("@")[0])
    m = re.search(r"[6-9]\d{9}$", digits)
    return m.group(0) if m else None


def hash_id(value: str) -> str:
    """SHA-256 with a server-side pepper. Raw UPI ids and phone numbers are never stored or used as keys."""
    return hashlib.sha256(f"{settings.hash_pepper}:{value}".encode()).hexdigest()


def hash_upi(raw: str) -> str:
    return hash_id(normalise_id(raw))


def hash_phone(phone: str) -> str:
    return hash_id(f"phone:{phone}")


def create_token(user_id: int, name: str, role: Role) -> str:
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "name": name,
        "role": role,
        "iat": now,
        "exp": now + timedelta(minutes=settings.token_minutes),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=ALGORITHM)


def decode_token(token: str) -> dict:
    return jwt.decode(token, settings.jwt_secret, algorithms=[ALGORITHM])
