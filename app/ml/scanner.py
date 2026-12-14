"""Scam Message Scanner: shared regex red flags + an optional TF-IDF / logistic-regression model.

Rules come from shared/scamRules.json (the same file the on-device scanner uses). Span offsets
are returned in UTF-16 code units so they line up with JavaScript string indices."""

from __future__ import annotations

import logging
import re
from functools import lru_cache
from typing import Any

from app.core.config import ML_DIR
from app.engine.policy import scam_rules

log = logging.getLogger("finshield.scanner")
MODEL_PATH = ML_DIR / "model" / "scam_model.joblib"


@lru_cache
def _compiled() -> list[tuple[dict[str, Any], re.Pattern[str]]]:
    return [(r, re.compile(r["pattern"], re.IGNORECASE)) for r in scam_rules()["rules"]]


@lru_cache
def load_model() -> Any | None:
    if not MODEL_PATH.exists():
        log.warning("Scam model not found at %s; scanner runs on rules only. Run: npm run train:model", MODEL_PATH)
        return None
    import joblib

    return joblib.load(MODEL_PATH)


def _utf16(text: str, index: int) -> int:
    return len(text[:index].encode("utf-16-le")) // 2


def find_spans(text: str) -> list[dict[str, Any]]:
    spans = []
    for rule, rx in _compiled():
        for m in rx.finditer(text):
            if m.end() == m.start():
                continue
            spans.append(
                {
                    "start": _utf16(text, m.start()),
                    "end": _utf16(text, m.end()),
                    "rule_id": rule["id"],
                    "severity": rule["severity"],
                }
            )
    return sorted(spans, key=lambda s: (s["start"], -s["end"]))


def merge_spans(spans: list[dict[str, Any]]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for s in spans:
        if out and s["start"] < out[-1]["end"]:
            last = out[-1]
            last["end"] = max(last["end"], s["end"])
            if s["severity"] == "high":
                last["severity"] = "high"
        else:
            out.append(dict(s))
    return out


def rule_score(rule_ids: list[str]) -> int:
    pts = scam_rules()["points"]
    by_id = {r["id"]: r for r in scam_rules()["rules"]}
    return min(100, sum(pts[by_id[i]["severity"]] for i in rule_ids if i in by_id))


def verdict_for(score: int) -> str:
    v = scam_rules()["verdict"]
    if score >= v["scam_min"]:
        return "SCAM"
    if score >= v["suspicious_min"]:
        return "SUSPICIOUS"
    return "SAFE"


def blend_score(rule: int, model_probability: float | None) -> int:
    if model_probability is None:
        return rule
    b = scam_rules()["model_blend"]
    blended = int(model_probability * 100 * b["model_weight"] + rule * b["rule_weight"] + 0.5)
    return min(100, max(rule, blended))


def confidence_for(verdict: str, score: int) -> int:
    return max(55, 100 - score) if verdict == "SAFE" else max(55, score)


def model_probability(text: str) -> float | None:
    model = load_model()
    if model is None:
        return None
    return float(model.predict_proba([text])[0][1])


def scan(text: str, use_model: bool = True) -> dict[str, Any]:
    spans = find_spans(text)
    ids = list(dict.fromkeys(s["rule_id"] for s in spans))
    rule = rule_score(ids)
    prob = model_probability(text) if use_model else None
    score = blend_score(rule, prob)
    verdict = verdict_for(score)
    by_id = {r["id"]: r for r in scam_rules()["rules"]}
    return {
        "verdict": verdict,
        "confidence": confidence_for(verdict, score),
        "score": score,
        "model_probability": None if prob is None else round(prob, 4),
        "flags": [{"id": i, "label": by_id[i]["label"], "severity": by_id[i]["severity"]} for i in ids],
        "spans": merge_spans(spans),
        "advice": scam_rules()["advice"][verdict],
    }
