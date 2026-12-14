"""Risk check, payment confirmation and payment controls."""

import json
import time
import uuid
from datetime import timedelta

from fastapi import APIRouter, HTTPException, Request, status
from sqlmodel import select

from app.core import audit, events
from app.core.config import settings
from app.core.security import hash_id, hash_upi, limiter
from app.engine import ledger
from app.engine.directory import lookup_fri, receiver_kind, verified_domains
from app.engine.policy import risk_policy
from app.engine.risk import RiskContext, RiskInput, evaluate_risk, needs_pause_and_think
from app.models.schemas import CheckIn, CheckOut, ConfirmIn, ConfirmOut, ControlsIn
from app.models.tables import Check, Device, GuardianRequest, Transfer, User, utcnow

from .deps import PayerUser, SessionDep

router = APIRouter(prefix="/api/v1", tags=["payments"])

FRI_ORDER = {"MEDIUM": 1, "HIGH": 2, "VERY_HIGH": 3}
NEXT_STEP = {
    "ALLOW": "Safe to pay. Confirm to complete the payment.",
    "VERIFY": "Pause and verify with OTP or biometric before paying.",
    "BLOCK": "Payment stopped. Do not pay. Report the receiver on 1930 if you were contacted.",
}


def user_controls(user: User) -> dict:
    return {**risk_policy()["controls"]["defaults"], **json.loads(user.controls_json or "{}")}


def _device_known(session, user: User, device_id: str) -> bool:
    device_hash = hash_id(f"device:{device_id}")
    d = session.exec(select(Device).where(Device.user_id == user.id, Device.device_hash == device_hash)).first()
    return bool(d and d.trusted)


@router.post("/check-payment", response_model=CheckOut)
@limiter.limit(lambda: settings.rate_limit)
def check_payment(request: Request, body: CheckIn, user: PayerUser, session: SessionDep) -> CheckOut:
    t0 = time.perf_counter()
    target_hash = hash_upi(body.target_account)
    kind = receiver_kind(body.target_account)

    # FRI: our own hashed lookup; a client tag can only raise the level, never lower it.
    fri = lookup_fri(body.target_account)
    fri_level = fri["level"] if fri else None
    if body.fri_tag and FRI_ORDER[body.fri_tag] > FRI_ORDER.get(fri_level or "", 0):
        fri_level = body.fri_tag

    # Everything below is derived on the server, not trusted from the client.
    is_new = kind == "unknown" and (
        body.is_new_payee or not ledger.has_paid_before(session, user.id, target_hash)
    )
    result = evaluate_risk(
        RiskInput(
            receiver_id=body.target_account,
            amount=body.amount,
            hour=body.time_of_day,
            merchant=body.merchant,
            source=body.source,
        ),
        RiskContext(
            receiver_kind=kind,
            is_new_payee=is_new,
            fri_level=fri_level,
            known_device=_device_known(session, user, body.device_id),
            vpn=body.dev_metadata.vpn_detected,
            emulator=body.dev_metadata.is_emulator,
            mule_transfers=ledger.mule_transfers(session, target_hash),
            recent_payments=ledger.recent_payments(session, user.id),
            history_amounts=ledger.history_amounts(session, user.id),
            spent_today=ledger.spent_today(session, user.id),
            controls=user_controls(user),
        ),
        verified_domains(),
    )

    check = Check(
        id=str(uuid.uuid4()),
        user_id=user.id,
        target_hash=target_hash,
        receiver_name=body.receiver_name,
        amount=body.amount,
        score=result.score,
        level=result.level,
        decision=result.decision,
        reasons_json=json.dumps([r["id"] for r in result.reasons]),
    )
    session.add(check)
    audit.record(
        session,
        "risk_check",
        {
            "check_id": check.id,
            "user_id": user.id,
            "target": target_hash,
            "amount": body.amount,
            "score": result.score,
            "decision": result.decision,
            "reasons": [r["id"] for r in result.reasons],
        },
    )
    session.commit()

    ms = round((time.perf_counter() - t0) * 1000, 2)
    events.publish(
        {
            "id": check.id[:8],
            "amount": body.amount,
            "target": body.target_account[:3] + "…@" + body.target_account.split("@")[-1]
            if "@" in body.target_account
            else body.target_account[:3] + "…",
            "decision": result.decision,
            "score": result.score,
            "processing_ms": ms,
            "simulated": False,
        }
    )

    next_step = NEXT_STEP[result.decision]
    if result.decision != "BLOCK" and needs_pause_and_think(result.decision, body.amount, is_new):
        next_step = "Pause & Think first, then verify. " + next_step

    return CheckOut(
        check_id=check.id,
        risk_score=result.score,
        risk_level=result.level,
        decision=result.decision,
        reasons=result.reasons,
        explainable_ai=[r["text"] for r in result.reasons],
        next_step=next_step,
        processing_ms=ms,
        fri={**fri, "level": fri_level} if fri else ({"level": fri_level, "reports": 0, "name": ""} if fri_level else None),
        is_new_payee=is_new,
        policy_version=risk_policy()["version"],
    )


# Kept for v1 clients: same contract as /check-payment.
router.add_api_route(
    "/process-payment", check_payment, methods=["POST"], response_model=CheckOut, include_in_schema=False
)


@router.post("/confirm-payment", response_model=ConfirmOut)
@limiter.limit(lambda: settings.rate_limit)
def confirm_payment(request: Request, body: ConfirmIn, user: PayerUser, session: SessionDep) -> ConfirmOut:
    check = session.get(Check, body.check_id)
    if not check or check.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "check_not_found")
    if check.consumed:
        raise HTTPException(status.HTTP_409_CONFLICT, "check_already_used")
    if utcnow() - check.created_at > timedelta(seconds=settings.check_ttl_seconds):
        raise HTTPException(status.HTTP_409_CONFLICT, "check_expired")
    if check.decision == "BLOCK":
        raise HTTPException(status.HTTP_409_CONFLICT, "blocked")

    if body.guardian_request_id:
        gr = session.get(GuardianRequest, body.guardian_request_id)
        if not gr or gr.check_id != check.id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "guardian_request_not_found")
        if gr.status != "APPROVED":
            raise HTTPException(status.HTTP_409_CONFLICT, "guardian_not_approved")
    if check.decision == "VERIFY" and body.verified_by == "none":
        raise HTTPException(status.HTTP_409_CONFLICT, "verification_required")
    if body.verified_by == "guardian" and not body.guardian_request_id:
        raise HTTPException(status.HTTP_409_CONFLICT, "guardian_not_approved")

    spent = ledger.spent_today(session, user.id)
    error = ledger.check_debit(user, check.amount, spent, user_controls(user)["daily_limit"])
    if error:
        raise HTTPException(status.HTTP_409_CONFLICT, error)

    tx = Transfer(
        id=str(uuid.uuid4()),
        user_id=user.id,
        check_id=check.id,
        target_hash=check.target_hash,
        amount=check.amount,
        verified_by=body.verified_by,
    )
    user.balance = round(user.balance - check.amount, 2)
    check.consumed = True
    session.add_all([tx, user, check])
    audit.record(
        session,
        "payment_confirmed",
        {"transaction_id": tx.id, "check_id": check.id, "user_id": user.id, "amount": check.amount,
         "verified_by": body.verified_by},
    )
    session.commit()
    return ConfirmOut(
        transaction_id=tx.id, status="COMPLETED", balance=user.balance, spent_today=spent + check.amount
    )


@router.get("/controls")
def get_controls(user: PayerUser) -> dict:
    return user_controls(user)


@router.put("/controls")
def put_controls(body: ControlsIn, user: PayerUser, session: SessionDep) -> dict:
    user.controls_json = body.model_dump_json()
    session.add(user)
    audit.record(session, "controls_updated", {"user_id": user.id, **body.model_dump()})
    session.commit()
    return user_controls(user)


@router.get("/me")
def me(user: PayerUser, session: SessionDep) -> dict:
    return {
        "name": user.name,
        "balance": user.balance,
        "spent_today": ledger.spent_today(session, user.id),
        "controls": user_controls(user),
    }
