from app.ml.scanner import blend_score, find_spans, load_model, merge_spans, scan, verdict_for


def test_endpoint_flags_fake_kyc(client):
    r = client.post(
        "/api/v1/scan-message",
        json={"text": "Your SBI KYC expires today, update at sbi-kyc.top or account will be blocked"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["verdict"] == "SCAM"
    assert {"fake_kyc", "lookalike_domain"} <= {f["id"] for f in body["flags"]}
    assert body["spans"] and all(s["end"] > s["start"] for s in body["spans"])
    assert body["processing_ms"] >= 0
    assert "OTP" in body["advice"] or "KYC" in body["advice"]


def test_endpoint_safe_message(client):
    r = client.post("/api/v1/scan-message", json={"text": "See you at the library at 5, bring the notes."})
    assert r.status_code == 200
    assert r.json()["verdict"] == "SAFE"


def test_endpoint_validates_input(client):
    assert client.post("/api/v1/scan-message", json={"text": ""}).status_code == 422
    assert client.post("/api/v1/scan-message", json={"text": "x" * 2001}).status_code == 422
    assert client.post("/api/v1/scan-message", json={"text": "hi", "extra": 1}).status_code == 422


def test_model_is_trained_and_separates_classes():
    model = load_model()
    assert model is not None, "run: npm run train:model"
    scam_p = model.predict_proba(["Pre-approved loan, no CIBIL check, pay Rs 499 file charge now"])[0][1]
    ham_p = model.predict_proba(["Are we meeting at the canteen for lunch?"])[0][1]
    assert scam_p > 0.5 > ham_p


def test_model_can_only_raise_the_rule_score():
    assert blend_score(70, 0.0) == 70
    assert blend_score(0, 1.0) == 70
    assert blend_score(35, None) == 35


def test_verdict_thresholds():
    assert verdict_for(0) == "SAFE"
    assert verdict_for(25) == "SUSPICIOUS"
    assert verdict_for(60) == "SCAM"


def test_spans_use_utf16_offsets_like_javascript():
    text = "😀 share your OTP now"
    spans = find_spans(text)
    otp = next(s for s in spans if s["rule_id"] == "otp_request")
    # The emoji is 2 UTF-16 units, so "share" starts at index 3 in JavaScript.
    assert otp["start"] == 3


def test_merge_spans_keeps_high_severity():
    merged = merge_spans(
        [
            {"start": 0, "end": 5, "rule_id": "urgency", "severity": "medium"},
            {"start": 3, "end": 9, "rule_id": "otp_request", "severity": "high"},
        ]
    )
    assert merged == [{"start": 0, "end": 9, "rule_id": "urgency", "severity": "high"}]


def test_nothing_is_stored():
    result = scan("share your OTP please")
    assert "text" not in result
