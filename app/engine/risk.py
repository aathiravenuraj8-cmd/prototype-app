"""Server risk engine. A line-for-line mirror of src/lib/riskEngine.ts, driven by the same
shared/riskPolicy.json. tests/test_shared_policy.py runs shared/policy_cases.json against it,
and vitest runs the same file against the TypeScript engine."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any, Literal

from .policy import level_for_score, reason_text, risk_policy

ReceiverKind = Literal["trusted_contact", "verified_merchant", "unknown"]


@dataclass
class RiskInput:
    receiver_id: str
    amount: float
    hour: int
    merchant: str | None = None
    source: Literal["manual", "qr"] = "manual"


@dataclass
class RiskContext:
    receiver_kind: ReceiverKind = "unknown"
    is_new_payee: bool = False
    fri_level: str | None = None
    known_device: bool | None = None
    vpn: bool = False
    emulator: bool = False
    mule_transfers: int = 0
    recent_payments: int = 0
    history_amounts: list[float] = field(default_factory=list)
    spent_today: float = 0
    controls: dict[str, Any] = field(default_factory=dict)


@dataclass
class RiskResult:
    score: int
    level: str
    decision: str
    reasons: list[dict[str, Any]]
    forced: bool


def normalise_domain(raw: str) -> str:
    d = raw.strip().lower()
    d = re.sub(r"^[a-z]+://", "", d)
    d = re.sub(r"^www\.", "", d)
    return re.split(r"[/?#]", d)[0]


def classify_merchant(merchant: str, verified_domains: list[str]) -> str | None:
    d = normalise_domain(merchant)
    if not d:
        return None
    if any(d == v or d.endswith(f".{v}") for v in verified_domains):
        return "verified"
    m = risk_policy()["merchant"]
    if any(d.endswith(t) for t in m["suspicious_tlds"]) or any(k in d for k in m["suspicious_keywords"]):
        return "suspicious"
    return "unrated"


def is_night_hour(hour: int) -> bool:
    return hour in risk_policy()["time"]["night_hours"]


def evaluate_risk(inp: RiskInput, ctx: RiskContext, verified_domains: list[str] | None = None) -> RiskResult:
    p = risk_policy()
    reasons: list[dict[str, Any]] = []
    control_reasons: list[dict[str, Any]] = []

    def add(rid: str, points: int) -> None:
        reasons.append({"id": rid, "points": points, "text": reason_text(rid)})

    def add_control(rid: str) -> None:
        control_reasons.append({"id": rid, "points": 0, "text": reason_text(rid)})

    amount = max(0.0, float(inp.amount or 0))
    score: float = p["base_score"]

    # Receiver
    if ctx.receiver_kind == "trusted_contact":
        add("trusted_contact", p["receiver"]["trusted_contact"])
    elif ctx.receiver_kind == "verified_merchant":
        add("verified_merchant", p["receiver"]["verified_merchant"])
    elif ctx.is_new_payee:
        add("new_payee", p["receiver"]["new_payee"])

    # Simulated FRI feed
    if ctx.fri_level:
        add(f"fri_{ctx.fri_level}", p["fri"][ctx.fri_level])

    # Amount
    a = p["amount"]
    tier = next((t for t in a["tiers"] if amount >= t["min"]), None)
    if tier:
        add(tier["id"], tier["points"])
    band = a["just_below_band"]
    if any(lim * (1 - band) <= amount < lim for lim in a["just_below_limits"]):
        add("amount_just_below", a["just_below_points"])
    hist = ctx.history_amounts or []
    if len(hist) >= a["average_min_history"]:
        avg = sum(hist) / len(hist)
        if avg > 0 and amount > avg * a["average_multiple"]:
            add("amount_vs_average", a["average_points"])

    # Merchant / website
    if inp.merchant:
        kind = classify_merchant(inp.merchant, verified_domains or [])
        if kind == "verified":
            add("merchant_verified", p["merchant"]["verified"])
        elif kind == "suspicious":
            add("merchant_suspicious", p["merchant"]["suspicious"])
        elif kind == "unrated":
            add("merchant_unrated", p["merchant"]["unrated"])

    # Time, device, network
    night = is_night_hour(inp.hour)
    if night:
        add("night_time", p["time"]["night_points"])
    if ctx.known_device is False:
        add("unknown_device", p["device"]["unknown_device"])
    if ctx.vpn:
        add("vpn", p["device"]["vpn"])
    if ctx.emulator:
        add("emulator", p["device"]["emulator"])

    # Velocity (CONFIRMED payments only, never risk checks)
    v = p["velocity"]
    if (ctx.mule_transfers or 0) >= v["mule_min_transfers"]:
        add("mule_ring", v["mule_points"])
    if (ctx.recent_payments or 0) >= v["burst_min_payments"]:
        add("rapid_burst", v["burst_points"])

    score += sum(r["points"] for r in reasons)

    # Payment controls (user-defined) force a BLOCK
    c = {**p["controls"]["defaults"], **(ctx.controls or {})}
    if amount > c["per_txn_limit"]:
        add_control("control_per_txn_limit")
    if (ctx.spent_today or 0) + amount > c["daily_limit"]:
        add_control("control_daily_limit")
    if not c["allow_qr"] and inp.source == "qr":
        add_control("control_qr_disabled")
    if not c["allow_new_payees"] and ctx.is_new_payee and ctx.receiver_kind == "unknown":
        add_control("control_new_payee_disabled")
    if not c["allow_night"] and night:
        add_control("control_night_disabled")

    forced = False
    # Math.round in JS rounds .5 up; mirror that instead of Python's banker's rounding.
    final = max(0, min(100, int(score + 0.5) if score >= 0 else -int(-score + 0.5)))
    if ctx.fri_level == "VERY_HIGH" and p["fri"]["very_high_forces_block"]:
        final = max(final, p["fri"]["very_high_min_score"])
        forced = True
    if control_reasons:
        final = max(final, p["controls"]["forced_min_score"])
        forced = True

    lvl = level_for_score(final)
    ordered = control_reasons + sorted(reasons, key=lambda r: -abs(r["points"]))
    if not ordered:
        ordered = [{"id": "baseline_ok", "points": 0, "text": reason_text("baseline_ok")}]
    return RiskResult(score=final, level=lvl["level"], decision=lvl["decision"], reasons=ordered, forced=forced)


def needs_pause_and_think(decision: str, amount: float, is_new_payee: bool) -> bool:
    limit = risk_policy()["pause_and_think"]["new_payee_amount"]
    return decision == "VERIFY" or (is_new_payee and amount > limit and decision != "BLOCK")
