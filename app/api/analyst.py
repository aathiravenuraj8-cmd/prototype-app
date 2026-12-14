"""Analyst view: KPIs, the mule-ring graph and a live Server-Sent Events feed."""

import asyncio
import json
import random
from collections.abc import AsyncIterator

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import StreamingResponse
from sqlmodel import Session, func, select

from app.core import audit, events
from app.core.db import engine
from app.engine.directory import fri_feed
from app.models.tables import Check, Transfer

from .deps import AnalystUser, SessionDep, user_from_token

router = APIRouter(prefix="/api/v1/analyst", tags=["analyst"])

# Seeded demo rings (simulated), the same shape the front end draws.
_RINGS = [
    ("98xx21@upi", 5, ["layer1.a@ybl", "layer1.b@ibl"], "cashout-atm-07", "a"),
    ("loanfast@ybl", 4, ["mule.kart@axl"], "crypto-otc-3", "b"),
]


def demo_graph() -> dict:
    nodes, links = [], []
    for hub, victims, layers, cashout, prefix in _RINGS:
        nodes.append({"id": hub, "label": hub, "kind": "hub"})
        for i in range(1, victims + 1):
            v = f"{prefix}-victim-{i}"
            nodes.append({"id": v, "label": f"victim {i}", "kind": "victim"})
            links.append({"source": v, "target": hub, "kind": "victim"})
        for layer in layers:
            nodes.append({"id": layer, "label": layer, "kind": "layer"})
            links.append({"source": hub, "target": layer, "kind": "layer"})
            links.append({"source": layer, "target": cashout, "kind": "cashout"})
        nodes.append({"id": cashout, "label": cashout, "kind": "cashout"})
    return {"nodes": nodes, "links": links}


@router.get("/summary")
def summary(_: AnalystUser, session: SessionDep) -> dict:
    screened = int(session.exec(select(func.count()).select_from(Check)).one())
    blocked_amount = float(
        session.exec(select(func.coalesce(func.sum(Check.amount), 0)).where(Check.decision == "BLOCK")).one()
    )
    avg_ms = 0.0  # processing time is not persisted; the stream carries live per-check timings
    rings = int(
        session.exec(
            select(func.count()).select_from(
                select(Transfer.target_hash).group_by(Transfer.target_hash).having(func.count() >= 3).subquery()
            )
        ).one()
    )
    ok, entries, _bad = audit.verify_chain(session)
    very_high = [e for e in fri_feed()["entries"] if e["level"] == "VERY_HIGH"]
    return {
        "kpis": {
            "screened": screened,
            "blocked_amount": blocked_amount,
            "avg_ms": avg_ms,
            "rings": rings + len(_RINGS),
        },
        "graph": demo_graph(),
        "alert": f"Fan-in detected: {very_high[0]['name']} received {very_high[0]['reports']} reports (simulated)"
        if very_high
        else None,
        "audit": {"valid": ok, "entries": entries},
        "simulated": True,
    }


@router.get("/audit/verify")
def verify_audit(_: AnalystUser, session: SessionDep) -> dict:
    ok, entries, bad = audit.verify_chain(session)
    return {"valid": ok, "entries": entries, "first_bad_id": bad}


# Simulated background traffic: each target keeps a plausible score range.
_TARGETS = {
    "canteen@sbi": (0, 10),
    "metro@paytm": (0, 15),
    "bookmart@ybl": (0, 20),
    "newcontact@ibl": (25, 60),
    "loanfast@ybl": (60, 95),
    "98xx21@upi": (85, 100),
}


def _simulated() -> dict:
    target = random.choice(list(_TARGETS))
    lo, hi = _TARGETS[target]
    score = random.randint(lo, hi)
    decision = "BLOCK" if score >= 70 else "VERIFY" if score >= 40 else "ALLOW"
    return {
        "id": f"sim-{random.randint(10000, 99999)}",
        "amount": random.choice([120, 650, 2000, 4999, 9500, 15000, 250]),
        "target": target,
        "decision": decision,
        "score": score,
        "processing_ms": round(random.uniform(2, 14), 2),
        "simulated": True,
    }


@router.get("/stream")
async def stream(
    request: Request,
    token: str = Query(min_length=10, max_length=2000),
    max_events: int = Query(default=0, ge=0, le=100_000, description="0 = unlimited (tests use a small number)"),
    interval: float = Query(default=1.6, ge=0.05, le=10),
) -> StreamingResponse:
    """SSE. EventSource cannot send headers, so the JWT comes as a query parameter."""
    with Session(engine) as session:
        user = user_from_token(token, session)
        if user.role != "analyst":
            raise HTTPException(403, "forbidden_role")

    async def gen() -> AsyncIterator[str]:
        q = events.subscribe()
        sent = 0
        try:
            yield "retry: 3000\n\n"
            while max_events == 0 or sent < max_events:
                if await request.is_disconnected():
                    break
                try:
                    event = await asyncio.wait_for(q.get(), timeout=interval)
                except TimeoutError:
                    event = _simulated()
                yield f"data: {json.dumps(event)}\n\n"
                sent += 1
        finally:
            events.unsubscribe(q)

    return StreamingResponse(
        gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
