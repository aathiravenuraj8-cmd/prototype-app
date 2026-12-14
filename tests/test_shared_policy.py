"""Runs shared/policy_cases.json (also run by vitest) against the Python engines."""

import json

import pytest

from app.core.config import SHARED_DIR
from app.engine.directory import verified_domains
from app.engine.risk import RiskContext, RiskInput, evaluate_risk, needs_pause_and_think
from app.ml.scanner import scan

CASES = json.loads((SHARED_DIR / "policy_cases.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("case", CASES["risk_cases"], ids=lambda c: c["name"])
def test_risk_case(case):
    inp = case["input"]
    result = evaluate_risk(
        RiskInput(
            receiver_id=inp["receiver_id"],
            amount=inp["amount"],
            hour=inp["hour"],
            merchant=inp.get("merchant"),
            source=inp.get("source", "manual"),
        ),
        RiskContext(**case["context"]),
        verified_domains(),
    )
    exp = case["expect"]
    assert result.score == exp["score"]
    assert result.level == exp["level"]
    assert result.decision == exp["decision"]
    assert {r["id"] for r in result.reasons} == set(exp["reasons"])


@pytest.mark.parametrize("case", CASES["scan_cases"], ids=lambda c: c["name"])
def test_scan_case_rules_only(case):
    r = scan(case["text"], use_model=False)
    assert {f["id"] for f in r["flags"]} == set(case["expect_rules"])
    assert r["verdict"] == case["expect_verdict"]


def test_pause_and_think_rule():
    assert needs_pause_and_think("VERIFY", 100, False)
    assert needs_pause_and_think("ALLOW", 5001, True)
    assert not needs_pause_and_think("ALLOW", 5000, True)
    assert not needs_pause_and_think("BLOCK", 9000, True)


def test_control_reasons_come_first():
    r = evaluate_risk(
        RiskInput(receiver_id="amma@oksbi", amount=30000, hour=12),
        RiskContext(receiver_kind="trusted_contact"),
    )
    assert r.reasons[0]["id"] == "control_per_txn_limit"
    assert r.forced
