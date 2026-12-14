"""Request / response schemas. Every input is validated here before it reaches the engine."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

FriLevel = Literal["MEDIUM", "HIGH", "VERY_HIGH"]
UPI_RE = r"^[a-z0-9_][a-z0-9._-]{1,63}@[a-z0-9][a-z0-9._-]{1,31}$"
PHONE_RE = r"^(\+?91)?[6-9]\d{9}$"
SAFE_TEXT_RE = r"^[^<>{}]*$"


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class LoginIn(Strict):
    name: str = Field(min_length=1, max_length=40, pattern=SAFE_TEXT_RE)
    role: Literal["user", "guardian", "analyst"] = "user"
    device_id: str = Field(min_length=8, max_length=80, pattern=r"^[A-Za-z0-9._:-]+$")


class LoginOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


class DevMetadata(Strict):
    vpn_detected: bool = False
    is_emulator: bool = False


class CheckIn(Strict):
    target_account: str = Field(min_length=3, max_length=100)
    receiver_name: str = Field(default="", max_length=60, pattern=SAFE_TEXT_RE)
    amount: float = Field(gt=0, le=1_000_000)
    merchant: str | None = Field(default=None, max_length=120, pattern=SAFE_TEXT_RE)
    is_new_payee: bool = False
    fri_tag: FriLevel | None = None
    device_id: str = Field(min_length=8, max_length=80, pattern=r"^[A-Za-z0-9._:-]+$")
    time_of_day: int = Field(ge=0, le=23)
    source: Literal["manual", "qr"] = "manual"
    dev_metadata: DevMetadata = DevMetadata()

    @field_validator("target_account")
    @classmethod
    def _upi(cls, v: str) -> str:
        import re

        v = v.lower()
        if "@" not in v:
            v = re.sub(r"[\s-]", "", v)
            if re.match(PHONE_RE, v):
                return v
        elif re.match(UPI_RE, v):
            return v
        raise ValueError("target_account must be a UPI id (name@bank) or a 10-digit mobile number")


class ReasonOut(BaseModel):
    id: str
    points: int
    text: str


class FriOut(BaseModel):
    level: FriLevel
    reports: int
    name: str


class CheckOut(BaseModel):
    check_id: str
    risk_score: int
    risk_level: Literal["LOW", "MEDIUM", "HIGH"]
    decision: Literal["ALLOW", "VERIFY", "BLOCK"]
    reasons: list[ReasonOut]
    explainable_ai: list[str]
    next_step: str
    processing_ms: float
    fri: FriOut | None
    is_new_payee: bool
    policy_version: str


class ConfirmIn(Strict):
    check_id: str = Field(min_length=8, max_length=64, pattern=r"^[A-Za-z0-9-]+$")
    verified_by: Literal["none", "otp", "biometric", "guardian"] = "none"
    guardian_request_id: str | None = Field(default=None, max_length=64, pattern=r"^[A-Za-z0-9-]+$")


class ConfirmOut(BaseModel):
    transaction_id: str
    status: Literal["COMPLETED"]
    balance: float
    spent_today: float


class ControlsIn(Strict):
    daily_limit: float = Field(ge=0, le=1_000_000)
    per_txn_limit: float = Field(ge=0, le=1_000_000)
    allow_qr: bool = True
    allow_new_payees: bool = True
    allow_night: bool = True


class ScanIn(Strict):
    text: str = Field(min_length=1, max_length=2000)


class GuardianRequestIn(Strict):
    check_id: str = Field(min_length=8, max_length=64, pattern=r"^[A-Za-z0-9-]+$")
    guardian_name: str = Field(min_length=1, max_length=40, pattern=SAFE_TEXT_RE)


class GuardianDecideIn(Strict):
    approve: bool
