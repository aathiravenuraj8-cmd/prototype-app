"""Velocity counters and the ledger. Both read only CONFIRMED transfers, so cancelling a
payment or re-checking it can never inflate the mule-ring counter."""

from __future__ import annotations

from datetime import datetime, timedelta

from sqlmodel import Session, func, select

from app.models.tables import Transfer, User, utcnow

from .policy import risk_policy


def mule_transfers(session: Session, target_hash: str, now: datetime | None = None) -> int:
    """Confirmed transfers into one account (from anyone) inside the mule window."""
    now = now or utcnow()
    since = now - timedelta(seconds=risk_policy()["velocity"]["mule_window_seconds"])
    stmt = select(func.count()).select_from(Transfer).where(
        Transfer.target_hash == target_hash, Transfer.created_at >= since
    )
    return int(session.exec(stmt).one())


def recent_payments(session: Session, user_id: int, now: datetime | None = None) -> int:
    now = now or utcnow()
    since = now - timedelta(seconds=risk_policy()["velocity"]["burst_window_seconds"])
    stmt = select(func.count()).select_from(Transfer).where(
        Transfer.user_id == user_id, Transfer.created_at >= since
    )
    return int(session.exec(stmt).one())


def history_amounts(session: Session, user_id: int, limit: int = 20) -> list[float]:
    stmt = (
        select(Transfer.amount)
        .where(Transfer.user_id == user_id)
        .order_by(Transfer.created_at.desc())
        .limit(limit)
    )
    return [float(a) for a in session.exec(stmt).all()]


def has_paid_before(session: Session, user_id: int, target_hash: str) -> bool:
    stmt = select(Transfer.id).where(Transfer.user_id == user_id, Transfer.target_hash == target_hash).limit(1)
    return session.exec(stmt).first() is not None


def spent_today(session: Session, user_id: int, now: datetime | None = None) -> float:
    now = now or utcnow()
    start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    stmt = select(func.coalesce(func.sum(Transfer.amount), 0)).where(
        Transfer.user_id == user_id, Transfer.created_at >= start
    )
    return float(session.exec(stmt).one())


def check_debit(user: User, amount: float, spent: float, daily_limit: float) -> str | None:
    """Returns an error code or None when the debit is allowed."""
    if amount <= 0:
        return "invalid_amount"
    if amount > user.balance:
        return "insufficient_funds"
    if spent + amount > daily_limit:
        return "daily_limit"
    return None
