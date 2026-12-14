import types

from app.api import scanner


def test_scan_endpoint_is_rate_limited(client, monkeypatch):
    monkeypatch.setattr(scanner, "settings", types.SimpleNamespace(rate_limit="3/minute"))
    codes = [
        client.post("/api/v1/scan-message", json={"text": f"rate limit probe {i}"}).status_code for i in range(6)
    ]
    assert 429 in codes
    assert codes[:3] == [200, 200, 200]
