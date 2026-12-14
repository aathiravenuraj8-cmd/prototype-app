import os
import uuid

# Configure before the app is imported: in-memory DB, generous rate limit, fixed test secrets.
os.environ["FINSHELD_DB_URL"] = "sqlite://"
os.environ["FINSHELD_RATE_LIMIT"] = "10000/minute"
os.environ.setdefault("FINSHELD_JWT_SECRET", "test-jwt-secret")
os.environ.setdefault("FINSHELD_AUDIT_KEY", "test-audit-key")
os.environ.setdefault("FINSHELD_HASH_PEPPER", "test-pepper")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c


def _login(client, name=None, role="user", device_id=None):
    name = name or f"user-{uuid.uuid4().hex[:8]}"
    device_id = device_id or f"dev-{uuid.uuid4().hex}"
    r = client.post("/api/v1/auth/demo-login", json={"name": name, "role": role, "device_id": device_id})
    assert r.status_code == 200, r.text
    return {"token": r.json()["access_token"], "device_id": device_id, "name": name, "user": r.json()["user"]}


@pytest.fixture
def login(client):
    return lambda **kw: _login(client, **kw)


def auth(session):
    return {"Authorization": f"Bearer {session['token']}"}


def check_body(session, target, amount, **extra):
    body = {
        "target_account": target,
        "receiver_name": "Test Receiver",
        "amount": amount,
        "merchant": None,
        "is_new_payee": False,
        "fri_tag": None,
        "device_id": session["device_id"],
        "time_of_day": 13,
        "source": "manual",
        "dev_metadata": {"vpn_detected": False, "is_emulator": False},
    }
    body.update(extra)
    return body
