from fastapi import APIRouter

from app.engine.directory import fri_feed
from app.engine.policy import risk_policy, scam_rules
from app.ml.scanner import load_model

router = APIRouter(tags=["meta"])


@router.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "service": "FinShield API",
        "policy_version": risk_policy()["version"],
        "scam_model_loaded": load_model() is not None,
        "simulated": True,
    }


@router.get("/api/v1/policy")
def policy() -> dict:
    return {"risk": risk_policy(), "scam_rules": scam_rules()}


@router.get("/api/v1/fri/info")
def fri_info() -> dict:
    """Describes the simulated FRI feed without exposing its identifiers."""
    feed = fri_feed()
    return {"label": feed["label"], "updated": feed["updated"], "entries": len(feed["entries"])}
