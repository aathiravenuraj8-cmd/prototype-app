"""Guardian Mode: a trusted person approves or denies a risky payment from a second device."""

import uuid

from fastapi import APIRouter, HTTPException, status
from sqlmodel import select

from app.core import audit
from app.models.schemas import GuardianDecideIn, GuardianRequestIn
from app.models.tables import Check, GuardianRequest, utcnow

from .deps import GuardianUser, PayerUser, SessionDep

router = APIRouter(prefix="/api/v1/guardian", tags=["guardian"])


def _out(gr: GuardianRequest, check: Check | None = None) -> dict:
    out = {"id": gr.id, "status": gr.status, "check_id": gr.check_id, "guardian_name": gr.guardian_name}
    if check:
        out.update(amount=check.amount, receiver_name=check.receiver_name, score=check.score,
                   decision=check.decision)
    return out


@router.post("/requests", status_code=status.HTTP_201_CREATED)
def create_request(body: GuardianRequestIn, user: PayerUser, session: SessionDep) -> dict:
    check = session.get(Check, body.check_id)
    if not check or check.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "check_not_found")
    if check.consumed:
        raise HTTPException(status.HTTP_409_CONFLICT, "check_already_used")
    gr = GuardianRequest(
        id=str(uuid.uuid4()), check_id=check.id, user_id=user.id, guardian_name=body.guardian_name
    )
    session.add(gr)
    audit.record(session, "guardian_requested", {"request_id": gr.id, "check_id": check.id, "user_id": user.id})
    session.commit()
    return _out(gr)


@router.get("/requests")
def list_requests(guardian: GuardianUser, session: SessionDep) -> list[dict]:
    rows = session.exec(
        select(GuardianRequest, Check)
        .join(Check, Check.id == GuardianRequest.check_id)
        .where(GuardianRequest.guardian_name == guardian.name, GuardianRequest.status == "PENDING")
        .order_by(GuardianRequest.created_at.desc())
    ).all()
    return [_out(gr, check) for gr, check in rows]


@router.get("/requests/{request_id}")
def get_request(request_id: str, user: PayerUser, session: SessionDep) -> dict:
    gr = session.get(GuardianRequest, request_id)
    if not gr or gr.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "not_found")
    return _out(gr)


@router.post("/requests/{request_id}/decide")
def decide(request_id: str, body: GuardianDecideIn, guardian: GuardianUser, session: SessionDep) -> dict:
    gr = session.get(GuardianRequest, request_id)
    if not gr or gr.guardian_name.lower() != guardian.name.lower():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "not_found")
    if gr.status != "PENDING":
        raise HTTPException(status.HTTP_409_CONFLICT, "already_decided")
    gr.status = "APPROVED" if body.approve else "DENIED"
    gr.decided_at = utcnow()
    session.add(gr)
    audit.record(session, "guardian_decided", {"request_id": gr.id, "status": gr.status, "guardian_id": guardian.id})
    session.commit()
    return _out(gr)
