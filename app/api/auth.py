"""Demo login. No passwords: the demo identifies a person by name and role and issues a JWT."""

from fastapi import APIRouter, Request
from sqlmodel import select

from app.core import audit
from app.core.config import settings
from app.core.security import create_token, hash_id, limiter
from app.engine.policy import risk_policy
from app.models.schemas import LoginIn, LoginOut
from app.models.tables import Device, User

from .deps import SessionDep

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


@router.post("/demo-login", response_model=LoginOut)
@limiter.limit(lambda: settings.rate_limit)
def demo_login(request: Request, body: LoginIn, session: SessionDep) -> LoginOut:
    user = session.exec(select(User).where(User.name == body.name, User.role == body.role)).first()
    if user is None:
        user = User(name=body.name, role=body.role, balance=risk_policy()["ledger"]["opening_balance"])
        session.add(user)
        session.flush()

    # The first device a user signs in from becomes their trusted device.
    device_hash = hash_id(f"device:{body.device_id}")
    known = session.exec(select(Device).where(Device.user_id == user.id)).all()
    if not any(d.device_hash == device_hash for d in known):
        session.add(Device(user_id=user.id, device_hash=device_hash, trusted=not known))

    audit.record(session, "login", {"user_id": user.id, "role": user.role, "device": device_hash[:16]})
    session.commit()
    session.refresh(user)
    return LoginOut(
        access_token=create_token(user.id, user.name, body.role),
        user={"name": user.name, "role": user.role, "balance": user.balance},
    )
