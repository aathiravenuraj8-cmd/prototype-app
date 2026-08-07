from fastapi import FastAPI
from pydantic import BaseModel
from sklearn.ensemble import IsolationForest
import numpy as np
from typing import List

app = FastAPI(title="FinShield AI Engine")

# Train Isolation Forest on baseline features:
# [Amount ($), Time_of_Day (0-23), Location_Risk (0.0-1.0), Is_Known_Device (0 or 1)]
X_train = np.array([
    [10, 14, 0.1, 1], [50, 18, 0.1, 1], [100, 10, 0.2, 1],  # Normal transactions
    [15, 12, 0.1, 1], [30, 9, 0.1, 1],
    [5000, 3, 0.9, 0], [9000, 2, 0.8, 0]                    # Anomalous behavior
])
model = IsolationForest(contamination=0.2, random_state=42)
model.fit(X_train)

# Blacklists for hard rules
BLACKLISTED_ACCOUNTS = {"acc_hacker_99", "acc_scam_404"}
BLACKLISTED_DEVICES = {"dev_rooted_x9", "dev_emulator_01"}

class TransactionPayload(BaseModel):
    user_id: str
    target_account: str
    device_id: str
    amount: float
    time_of_day: int        # Hour 0-23
    location_risk: float    # 0.0 (home) to 1.0 (suspicious/different state)
    is_known_device: int    # 1 = Yes, 0 = No
    rapid_burst_count: int  # Transactions in last 60 seconds

@app.get("/")
def read_root():
    return {"status": "FinShield AI Security Engine Online"}

@app.post("/api/v1/process-payment")
async def process_payment(data: TransactionPayload):
    risk_reasons: List[str] = []
    
    # -------------------------------------------------------------
    # 1. ENHANCED RULE ENGINE (Deterministic Hard Checks)
    # -------------------------------------------------------------
    if data.target_account in BLACKLISTED_ACCOUNTS:
        return {
            "decision": "BLOCK",
            "risk_score": 100,
            "explainable_ai": ["Target account flagged on global threat blacklist"],
            "next_step": "Transaction denied. Incident logged to Threat Intelligence Dashboard."
        }
    
    if data.device_id in BLACKLISTED_DEVICES:
        return {
            "decision": "BLOCK",
            "risk_score": 100,
            "explainable_ai": ["Rooted or emulator device hardware fingerprint detected"],
            "next_step": "Transaction denied. Device flagged."
        }

    if data.rapid_burst_count > 5:
        return {
            "decision": "BLOCK",
            "risk_score": 95,
            "explainable_ai": ["Automated bot pattern: >5 rapid transactions in 60s"],
            "next_step": "Rate limit exceeded. Temporary lock applied."
        }

    # -------------------------------------------------------------
    # 2. FEATURE EXTRACTION & ISOLATION FOREST ML SCORING
    # -------------------------------------------------------------
    features = np.array([[data.amount, data.time_of_day, data.location_risk, data.is_known_device]])
    raw_score = model.decision_function(features)[0]
    risk_score = int(np.clip((0.5 - raw_score) * 100, 0, 100))

    # -------------------------------------------------------------
    # 3. EXPLAINABLE AI ENGINE (Generating Human-Readable Reasons)
    # -------------------------------------------------------------
    if data.amount > 3000:
        risk_reasons.append("Unusually high transaction amount")
    if data.time_of_day < 5 or data.time_of_day > 23:
        risk_reasons.append("Off-hours execution (Late night activity: 12 AM - 5 AM)")
    if data.location_risk > 0.6:
        risk_reasons.append("Unrecognized geographical region / IP hop")
    if data.is_known_device == 0:
        risk_reasons.append("Unrecognized hardware device fingerprint")

    if not risk_reasons:
        risk_reasons.append("Normal user spending pattern & recognized hardware profile")

    # -------------------------------------------------------------
    # 4. DECISION ENGINE & VERIFY FLOW COMPLETION
    # -------------------------------------------------------------
    if risk_score < 50:
        decision = "APPROVE"
        next_step = "Transaction processed successfully."
    elif 50 <= risk_score < 80:
        decision = "VERIFY"
        next_step = "Push Notification Sent -> User prompt: Review Risk Explanation -> Trigger Face ID / OTP"
    else:
        decision = "BLOCK"
        next_step = "Intercepted by FinShield Firewall. Logged to Threat Intelligence Center."

    return {
        "status": "success",
        "decision": decision,
        "risk_score": risk_score,
        "explainable_ai": risk_reasons,
        "next_step": next_step
    }