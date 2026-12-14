"""Loads shared/riskPolicy.json and shared/scamRules.json, the files the front end also reads."""

from __future__ import annotations

import json
from functools import lru_cache
from typing import Any

from app.core.config import SHARED_DIR


@lru_cache
def risk_policy() -> dict[str, Any]:
    return json.loads((SHARED_DIR / "riskPolicy.json").read_text(encoding="utf-8"))


@lru_cache
def scam_rules() -> dict[str, Any]:
    return json.loads((SHARED_DIR / "scamRules.json").read_text(encoding="utf-8"))


def level_for_score(score: int) -> dict[str, Any]:
    s = max(0, min(100, round(score)))
    levels = risk_policy()["levels"]
    return next((lvl for lvl in levels if lvl["min"] <= s <= lvl["max"]), levels[-1])


def reason_text(reason_id: str) -> str:
    return risk_policy()["reasons"].get(reason_id, reason_id.replace("_", " "))
