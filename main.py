from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any, List
import time
from collections import defaultdict

app = FastAPI(
    title="FinShield AI Risk Engine",
    description="Real-time transaction risk scoring & fraud detection API",
    version="1.0.0"
)

# ==========================================
# 1. CORS MIDDLEWARE (Required for Lovable / Frontend)
# ==========================================
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows requests from Lovable, localhost, or any frontend origin
    allow_credentials=True,
    allow_methods=["*"],  # Allows POST, GET, OPTIONS, etc.
    allow_headers=["*"],
)

# ==========================================
# 2. IN-MEMORY VELOCITY TRACKER (Mule Ring Detection)
# ==========================================
# Tracks transfer timestamps per target account: { "acc_mule_99": [timestamp1, timestamp2, ...] }
target_account_history = defaultdict(list)


# ==========================================
# 3. REQUEST & RESPONSE SCHEMAS
# ==========================================
class DeviceMetadata(BaseModel):
    ip_address: Optional[str] = "127.0.0.1"
    vpn_detected: Optional[bool] = False
    is_emulator: Optional[bool] = False
    battery_level: Optional[float] = 1.0


class TransactionPayload(BaseModel):
    user_id: str = Field(..., example="user_aathira_01")
    target_account: str = Field(..., example="acc_mule_99")
    device_id: str = Field(..., example="dev_iphone_15")
    amount: float = Field(..., example=4500.0)
    time_of_day: int = Field(..., ge=0, le=23, example=3, description="Hour of the day (0-23)")
    location_risk: float = Field(..., ge=0.0, le=1.0, example=0.85, description="0.0 (Safe) to 1.0 (High Risk)")
    is_known_device: int = Field(..., ge=0, le=1, example=0, description="1 if registered device, 0 if new")
    rapid_burst_count: Optional[int] = Field(1, example=1)
    dev_metadata: Optional[DeviceMetadata] = None


class RiskResponse(BaseModel):
    status: str
    decision: str  # "ALLOW", "VERIFY", "BLOCK"
    risk_score: int
    explainable_ai: List[str]
    next_step: str


# ==========================================
# 4. API ENDPOINTS
# ==========================================
@app.get("/")
def read_root():
    return {
        "service": "FinShield AI Risk Engine",
        "status": "Healthy",
        "version": "1.0.0"
    }


@app.post("/api/v1/process-payment", response_model=RiskResponse)
def process_payment(payload: TransactionPayload):
    current_time = time.time()
    risk_score = 0
    explainable_ai = []

    # --------------------------------------
    # A. MULE RING VELOCITY CHECK
    # --------------------------------------
    # Clean up older timestamps (> 10 mins / 600s) for the target account
    target_account = payload.target_account
    timestamps = [t for t in target_account_history[target_account] if current_time - t <= 600]
    timestamps.append(current_time)
    target_account_history[target_account] = timestamps

    # If account received 3+ transactions within 10 minutes -> Flag Mule Ring
    mule_ring_flag = len(timestamps) >= 3
    if mule_ring_flag:
        risk_score += 40
        explainable_ai.append("Mule Ring Alert: Target account received multiple rapid transfers in 10 mins")

    # --------------------------------------
    # B. TRANSACTION AMOUNT RULES
    # --------------------------------------
    if payload.amount > 3000.0:
        risk_score += 25
        explainable_ai.append("Unusually high transaction amount")
    elif payload.amount > 1000.0:
        risk_score += 10
        explainable_ai.append("Elevated transaction amount")

    # --------------------------------------
    # C. TIME OF DAY (Late Night Anomaly)
    # --------------------------------------
    if 0 <= payload.time_of_day <= 5:
        risk_score += 15
        explainable_ai.append("Off-hours execution (Late night activity: 12 AM - 5 AM)")

    # --------------------------------------
    # D. LOCATION & DEVICE RISK
    # --------------------------------------
    if payload.location_risk > 0.7:
        risk_score += 15
        explainable_ai.append("Unrecognized geographical region / IP hop")

    if payload.is_known_device == 0:
        risk_score += 10
        explainable_ai.append("Unrecognized hardware device fingerprint")

    # --------------------------------------
    # E. ADVANCED DEVICE METADATA CHECKS
    # --------------------------------------
    if payload.dev_metadata:
        if payload.dev_metadata.vpn_detected:
            risk_score += 15
            explainable_ai.append("Active VPN or Proxy route detected")
        if payload.dev_metadata.is_emulator:
            risk_score += 30
            explainable_ai.append("Virtual emulator execution environment detected")
        if payload.dev_metadata.battery_level and payload.dev_metadata.battery_level < 0.05:
            risk_score += 5
            explainable_ai.append("Anomalous device state (Critical battery level)")

    # Normalize max risk score to 100
    risk_score = min(risk_score, 100)

    # --------------------------------------
    # F. DECISION ENGINE
    # --------------------------------------
    if risk_score >= 70:
        decision = "BLOCK"
        next_step = "Transaction Rejected -> Account flagged for Fraud Analyst review"
    elif risk_score >= 40:
        decision = "VERIFY"
        next_step = "Push Notification Sent -> User prompt: Review Risk Explanation -> Trigger Face ID / OTP"
    else:
        decision = "ALLOW"
        next_step = "Transaction Executed Successfully"
        explainable_ai.append("Transaction matches expected user behavioral profile")

    return RiskResponse(
        status="success",
        decision=decision,
        risk_score=risk_score,
        explainable_ai=explainable_ai,
        next_step=next_step
    )