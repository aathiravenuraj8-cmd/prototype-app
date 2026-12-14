"""Database tables. Receiver identifiers are stored only as peppered SHA-256 hashes."""

from __future__ import annotations

from datetime import UTC, datetime

from sqlmodel import Field, SQLModel


def utcnow() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


class User(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True, max_length=40)
    role: str = Field(index=True, max_length=10)
    balance: float = 0
    controls_json: str = "{}"
    created_at: datetime = Field(default_factory=utcnow)


class Device(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    device_hash: str = Field(index=True)
    trusted: bool = False
    first_seen: datetime = Field(default_factory=utcnow)


class Check(SQLModel, table=True):
    """One risk check. Checks never move money and never feed the mule counter."""

    id: str = Field(primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    target_hash: str = Field(index=True)
    receiver_name: str = ""
    amount: float
    score: int
    level: str
    decision: str
    reasons_json: str
    consumed: bool = False
    created_at: datetime = Field(default_factory=utcnow, index=True)


class Transfer(SQLModel, table=True):
    """A confirmed payment. Velocity rules count only these rows."""

    id: str = Field(primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    check_id: str = Field(foreign_key="check.id", unique=True)
    target_hash: str = Field(index=True)
    amount: float
    verified_by: str = "none"
    created_at: datetime = Field(default_factory=utcnow, index=True)


class GuardianRequest(SQLModel, table=True):
    id: str = Field(primary_key=True)
    check_id: str = Field(foreign_key="check.id", index=True)
    user_id: int = Field(foreign_key="user.id")
    guardian_name: str = Field(max_length=40)
    status: str = "PENDING"
    created_at: datetime = Field(default_factory=utcnow)
    decided_at: datetime | None = None


class AuditLog(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    created_at: str
    event: str
    payload: str
    prev_mac: str
    mac: str
