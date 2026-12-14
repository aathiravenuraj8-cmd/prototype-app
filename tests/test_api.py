"""Endpoint tests: auth, risk checks, confirmation, ledger, mule-ring velocity, controls,
guardian, analyst, audit chain and input validation."""

import json
import uuid

from sqlmodel import Session, select

from app.core import audit
from app.core.db import engine
from app.models.tables import AuditLog, Transfer
from tests.conftest import auth, check_body


def _check(client, s, target, amount, **extra):
    r = client.post("/api/v1/check-payment", json=check_body(s, target, amount, **extra), headers=auth(s))
    assert r.status_code == 200, r.text
    return r.json()


def _confirm(client, s, check_id, verified_by="none", guardian_request_id=None):
    return client.post(
        "/api/v1/confirm-payment",
        json={"check_id": check_id, "verified_by": verified_by, "guardian_request_id": guardian_request_id},
        headers=auth(s),
    )


# ---------- meta & auth ----------


def test_health_and_policy(client):
    h = client.get("/health").json()
    assert h["status"] == "ok" and h["simulated"] is True
    p = client.get("/api/v1/policy").json()
    assert p["risk"]["levels"][1]["min"] == 40
    assert client.get("/api/v1/fri/info").json()["entries"] >= 1


def test_login_returns_jwt_and_opening_balance(login):
    s = login()
    assert s["token"].count(".") == 2
    assert s["user"]["balance"] == 24500
    assert s["user"]["role"] == "user"


def test_login_validates(client):
    bad = client.post("/api/v1/auth/demo-login", json={"name": "<script>", "role": "user", "device_id": "dev-12345678"})
    assert bad.status_code == 422
    bad_role = client.post("/api/v1/auth/demo-login", json={"name": "x", "role": "admin", "device_id": "dev-12345678"})
    assert bad_role.status_code == 422


def test_check_requires_token(client, login):
    s = login()
    r = client.post("/api/v1/check-payment", json=check_body(s, "canteen@sbi", 120))
    assert r.status_code == 401
    r = client.post(
        "/api/v1/check-payment", json=check_body(s, "canteen@sbi", 120), headers={"Authorization": "Bearer nope"}
    )
    assert r.status_code == 401


def test_roles_are_enforced(client, login):
    analyst = login(role="analyst")
    r = client.post("/api/v1/check-payment", json=check_body(analyst, "canteen@sbi", 120), headers=auth(analyst))
    assert r.status_code == 403
    user = login()
    assert client.get("/api/v1/analyst/summary", headers=auth(user)).status_code == 403


# ---------- the three judge journeys ----------


def test_journey_a_allow_and_debit(client, login):
    s = login()
    c = _check(client, s, "canteen@sbi", 120)
    assert (c["risk_score"], c["risk_level"], c["decision"]) == (0, "LOW", "ALLOW")
    assert c["processing_ms"] >= 0 and c["policy_version"] == "2.0.0"
    assert c["explainable_ai"] and c["reasons"][0]["id"] == "verified_merchant"
    r = _confirm(client, s, c["check_id"])
    assert r.status_code == 200, r.text
    assert r.json()["balance"] == 24380
    assert r.json()["spent_today"] == 120


def test_journey_b_verify_needs_step_up(client, login):
    s = login()
    c = _check(client, s, "rahul.k@okaxis", 4999)
    assert (c["risk_score"], c["decision"]) == (45, "VERIFY")
    assert c["is_new_payee"] is True
    assert _confirm(client, s, c["check_id"]).json()["detail"] == "verification_required"
    r = _confirm(client, s, c["check_id"], verified_by="otp")
    assert r.status_code == 200
    assert r.json()["balance"] == 24500 - 4999


def test_journey_c_very_high_fri_blocks(client, login):
    s = login()
    c = _check(client, s, "9876500021@upi", 15000)
    assert (c["risk_score"], c["decision"]) == (100, "BLOCK")
    assert c["fri"]["level"] == "VERY_HIGH" and c["fri"]["reports"] == 37
    assert _confirm(client, s, c["check_id"], verified_by="otp").json()["detail"] == "blocked"


def test_fri_matches_by_phone_number(client, login):
    s = login()
    c = _check(client, s, "98765 00021", 500)
    assert c["fri"]["level"] == "VERY_HIGH" and c["decision"] == "BLOCK"


def test_client_fri_tag_can_raise_but_not_lower(client, login):
    s = login()
    up = _check(client, s, "someone@okaxis", 100, fri_tag="HIGH")
    assert "fri_HIGH" in [r["id"] for r in up["reasons"]]
    # The server's own lookup says VERY_HIGH; a client claiming MEDIUM cannot lower it.
    down = _check(client, s, "9876500021@upi", 100, fri_tag="MEDIUM")
    assert down["fri"]["level"] == "VERY_HIGH" and down["decision"] == "BLOCK"


def test_process_payment_alias(client, login):
    s = login()
    r = client.post("/api/v1/process-payment", json=check_body(s, "canteen@sbi", 120), headers=auth(s))
    assert r.status_code == 200 and r.json()["decision"] == "ALLOW"


# ---------- derived context ----------


def test_unknown_device_is_derived_on_server(client, login):
    s = login()
    c = _check(client, s, "amma@oksbi", 100, device_id="sim-new-" + s["device_id"])
    assert "unknown_device" in [r["id"] for r in c["reasons"]]
    c2 = _check(client, s, "amma@oksbi", 100)
    assert "unknown_device" not in [r["id"] for r in c2["reasons"]]


def test_new_payee_becomes_known_after_a_confirmed_payment(client, login):
    s = login()
    target = f"friend{uuid.uuid4().hex[:6]}@okaxis"
    first = _check(client, s, target, 100)
    assert first["is_new_payee"] is True
    assert _confirm(client, s, first["check_id"], verified_by="otp").status_code == 200
    again = _check(client, s, target, 100)
    assert again["is_new_payee"] is False


# ---------- mule ring: only confirmed payments count ----------


def test_mule_ring_counts_only_confirmed_transfers(client, login):
    hub = f"hub{uuid.uuid4().hex[:6]}@okaxis"
    payers = [login() for _ in range(4)]

    # Many checks that are cancelled / re-checked must NOT inflate the counter.
    for s in payers:
        for _ in range(3):
            _check(client, s, hub, 300)
    probe = _check(client, payers[3], hub, 300)
    assert "mule_ring" not in [r["id"] for r in probe["reasons"]]

    # Two confirmed transfers: still below the threshold of 3.
    for s in payers[:2]:
        c = _check(client, s, hub, 300)
        assert _confirm(client, s, c["check_id"], verified_by="otp").status_code == 200
    probe = _check(client, payers[3], hub, 300)
    assert "mule_ring" not in [r["id"] for r in probe["reasons"]]

    # Third confirmed transfer trips the mule-ring rule for the next payer.
    c = _check(client, payers[2], hub, 300)
    assert _confirm(client, payers[2], c["check_id"], verified_by="otp").status_code == 200
    probe = _check(client, payers[3], hub, 300)
    assert "mule_ring" in [r["id"] for r in probe["reasons"]]


def test_a_check_can_be_confirmed_only_once(client, login):
    s = login()
    c = _check(client, s, "canteen@sbi", 50)
    assert _confirm(client, s, c["check_id"]).status_code == 200
    again = _confirm(client, s, c["check_id"])
    assert again.status_code == 409 and again.json()["detail"] == "check_already_used"
    with Session(engine) as db:
        assert len(db.exec(select(Transfer).where(Transfer.check_id == c["check_id"])).all()) == 1


def test_cannot_confirm_someone_elses_check(client, login):
    a, b = login(), login()
    c = _check(client, a, "canteen@sbi", 50)
    assert _confirm(client, b, c["check_id"]).status_code == 404


# ---------- ledger ----------


def test_insufficient_funds_rejected(client, login):
    s = login()
    client.put(
        "/api/v1/controls",
        json={"daily_limit": 200000, "per_txn_limit": 200000, "allow_qr": True, "allow_new_payees": True,
              "allow_night": True},
        headers=auth(s),
    )
    c = _check(client, s, "amma@oksbi", 30000)
    r = _confirm(client, s, c["check_id"], verified_by="otp")
    assert r.status_code == 409 and r.json()["detail"] == "insufficient_funds"


def test_daily_limit_rejected_at_confirm(client, login):
    s = login()
    client.put(
        "/api/v1/controls",
        json={"daily_limit": 1000, "per_txn_limit": 25000, "allow_qr": True, "allow_new_payees": True,
              "allow_night": True},
        headers=auth(s),
    )
    first = _check(client, s, "amma@oksbi", 600)
    second = _check(client, s, "amma@oksbi", 600)  # checked before the first one is confirmed
    assert _confirm(client, s, first["check_id"]).status_code == 200
    r = _confirm(client, s, second["check_id"], verified_by="otp")
    assert r.status_code == 409 and r.json()["detail"] == "daily_limit"


def test_controls_force_block(client, login):
    s = login()
    r = client.put(
        "/api/v1/controls",
        json={"daily_limit": 50000, "per_txn_limit": 25000, "allow_qr": False, "allow_new_payees": True,
              "allow_night": True},
        headers=auth(s),
    )
    assert r.status_code == 200 and r.json()["allow_qr"] is False
    c = _check(client, s, "canteen@sbi", 50, source="qr")
    assert c["decision"] == "BLOCK" and c["reasons"][0]["id"] == "control_qr_disabled"
    assert client.get("/api/v1/me", headers=auth(s)).json()["controls"]["allow_qr"] is False


# ---------- guardian ----------


def test_guardian_approval_flow(client, login):
    s = login()
    gname = f"Guard{uuid.uuid4().hex[:6]}"
    c = _check(client, s, "rahul.k@okaxis", 4999)
    gr = client.post("/api/v1/guardian/requests", json={"check_id": c["check_id"], "guardian_name": gname},
                     headers=auth(s))
    assert gr.status_code == 201
    rid = gr.json()["id"]

    # Not approved yet: the payment cannot go through on the guardian's authority.
    assert _confirm(client, s, c["check_id"], "guardian", rid).json()["detail"] == "guardian_not_approved"

    other = login(name="Someone Else", role="guardian")
    assert client.post(f"/api/v1/guardian/requests/{rid}/decide", json={"approve": True},
                       headers=auth(other)).status_code == 404

    g = login(name=gname, role="guardian")
    pending = client.get("/api/v1/guardian/requests", headers=auth(g)).json()
    assert [p["id"] for p in pending] == [rid] and pending[0]["amount"] == 4999
    d = client.post(f"/api/v1/guardian/requests/{rid}/decide", json={"approve": True}, headers=auth(g))
    assert d.json()["status"] == "APPROVED"
    assert client.post(f"/api/v1/guardian/requests/{rid}/decide", json={"approve": False},
                       headers=auth(g)).status_code == 409
    assert client.get(f"/api/v1/guardian/requests/{rid}", headers=auth(s)).json()["status"] == "APPROVED"
    assert _confirm(client, s, c["check_id"], "guardian", rid).status_code == 200


def test_guardian_denial_blocks_payment(client, login):
    s = login()
    gname = f"Guard{uuid.uuid4().hex[:6]}"
    c = _check(client, s, "rahul.k@okaxis", 4999)
    rid = client.post("/api/v1/guardian/requests", json={"check_id": c["check_id"], "guardian_name": gname},
                      headers=auth(s)).json()["id"]
    g = login(name=gname, role="guardian")
    client.post(f"/api/v1/guardian/requests/{rid}/decide", json={"approve": False}, headers=auth(g))
    assert _confirm(client, s, c["check_id"], "guardian", rid).json()["detail"] == "guardian_not_approved"


# ---------- analyst & audit ----------


def test_analyst_summary(client, login):
    a = login(role="analyst")
    r = client.get("/api/v1/analyst/summary", headers=auth(a))
    assert r.status_code == 200
    body = r.json()
    assert body["kpis"]["screened"] > 0
    assert body["graph"]["nodes"] and body["graph"]["links"]
    assert body["audit"]["valid"] is True


def test_analyst_stream_sends_events(client, login):
    a = login(role="analyst")
    with client.stream("GET", "/api/v1/analyst/stream",
                       params={"token": a["token"], "max_events": 2, "interval": 0.05}) as r:
        assert r.status_code == 200
        assert r.headers["content-type"].startswith("text/event-stream")
        data = [json.loads(line[6:]) for line in r.iter_lines() if line.startswith("data: ")]
    assert len(data) == 2
    assert {"amount", "decision", "score", "processing_ms"} <= set(data[0])


def test_analyst_stream_rejects_non_analyst(client, login):
    s = login()
    assert client.get("/api/v1/analyst/stream", params={"token": s["token"], "max_events": 1}).status_code == 403


def test_audit_log_is_hmac_chained_and_detects_tampering(client, login):
    s = login()
    _check(client, s, "canteen@sbi", 120)
    with Session(engine) as db:
        assert audit.verify_chain(db)[0] is True
        entry = db.exec(select(AuditLog).where(AuditLog.event == "risk_check").order_by(AuditLog.id.desc())).first()
        original = entry.payload
        assert "canteen" not in original  # receiver ids are hashed, never stored raw
        entry.payload = original.replace('"decision":"ALLOW"', '"decision":"BLOCK"')
        db.add(entry)
        db.commit()
        ok, _, bad = audit.verify_chain(db)
        assert ok is False and bad == entry.id
        entry.payload = original
        db.add(entry)
        db.commit()
        assert audit.verify_chain(db)[0] is True


def test_concurrent_requests_keep_the_audit_chain_intact(client, login):
    from concurrent.futures import ThreadPoolExecutor

    sessions = [login() for _ in range(4)]

    def run(i):
        s = sessions[i % 4]
        c = _check(client, s, "canteen@sbi", 10 + i)
        return _confirm(client, s, c["check_id"]).status_code

    with ThreadPoolExecutor(max_workers=8) as pool:
        codes = list(pool.map(run, range(16)))
    assert codes == [200] * 16
    with Session(engine) as db:
        assert audit.verify_chain(db)[0] is True


# ---------- validation ----------


def test_check_payment_validation(client, login):
    s = login()
    h = auth(s)
    bad = [
        check_body(s, "not-an-upi", 100),
        check_body(s, "canteen@sbi", -5),
        check_body(s, "canteen@sbi", 0),
        check_body(s, "canteen@sbi", 100, time_of_day=25),
        check_body(s, "canteen@sbi", 100, fri_tag="EXTREME"),
        check_body(s, "canteen@sbi", 100, receiver_name="<img src=x>"),
        {**check_body(s, "canteen@sbi", 100), "unexpected": True},
    ]
    for body in bad:
        assert client.post("/api/v1/check-payment", json=body, headers=h).status_code == 422, body


def test_cors_allows_only_configured_origins(client):
    ok = client.options("/health", headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "GET"})
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
    evil = client.options("/health", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"})
    assert "access-control-allow-origin" not in evil.headers
