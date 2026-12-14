"""Tamper-evident audit log: each entry's HMAC covers its payload and the previous entry's HMAC."""

from __future__ import annotations

import hashlib
import hmac
import json
from datetime import UTC, datetime

from sqlmodel import Session, select

from app.models.tables import AuditLog

from .config import settings

GENESIS = "0" * 64


def _mac(prev: str, created_at: str, event: str, payload: str) -> str:
    msg = "|".join([prev, created_at, event, payload]).encode()
    return hmac.new(settings.audit_key.encode(), msg, hashlib.sha256).hexdigest()


def record(session: Session, event: str, data: dict) -> AuditLog:
    """Appends an entry. Callers pass only hashed identifiers, never raw ids, OTPs or biometrics."""
    last = session.exec(select(AuditLog).order_by(AuditLog.id.desc()).limit(1)).first()
    prev = last.mac if last else GENESIS
    created_at = datetime.now(UTC).isoformat()
    payload = json.dumps(data, sort_keys=True, separators=(",", ":"), default=str)
    entry = AuditLog(
        created_at=created_at,
        event=event,
        payload=payload,
        prev_mac=prev,
        mac=_mac(prev, created_at, event, payload),
    )
    session.add(entry)
    return entry


def verify_chain(session: Session) -> tuple[bool, int, int | None]:
    """Returns (valid, entries_checked, first_bad_id)."""
    prev = GENESIS
    count = 0
    for entry in session.exec(select(AuditLog).order_by(AuditLog.id)):
        count += 1
        expected = _mac(prev, entry.created_at, entry.event, entry.payload)
        if entry.prev_mac != prev or not hmac.compare_digest(entry.mac, expected):
            return False, count, entry.id
        prev = entry.mac
    return True, count, None
