"""Demo directory (trusted contacts, verified merchants) and the simulated FRI feed.

The FRI feed is indexed by peppered SHA-256 hashes of the UPI id and phone number,
so lookups never use raw identifiers as keys."""

from __future__ import annotations

import json
from functools import lru_cache
from typing import Any

from app.core.config import DATA_DIR
from app.core.security import extract_phone, hash_phone, hash_upi, normalise_id


def _load(name: str) -> dict[str, Any]:
    return json.loads((DATA_DIR / name).read_text(encoding="utf-8"))


@lru_cache
def directory() -> dict[str, Any]:
    return _load("directory.json")


@lru_cache
def fri_feed() -> dict[str, Any]:
    return _load("fri_demo.json")


@lru_cache
def _trusted_hashes() -> frozenset[str]:
    return frozenset(hash_upi(c["upi"]) for c in directory()["trusted_contacts"])


@lru_cache
def _merchant_hashes() -> frozenset[str]:
    return frozenset(hash_upi(m["upi"]) for m in directory()["verified_merchants"])


def verified_domains() -> list[str]:
    return [m["domain"] for m in directory()["verified_merchants"]]


def receiver_kind(target: str) -> str:
    h = hash_upi(target)
    if h in _trusted_hashes():
        return "trusted_contact"
    if h in _merchant_hashes():
        return "verified_merchant"
    return "unknown"


@lru_cache
def _fri_index() -> dict[str, dict[str, Any]]:
    index: dict[str, dict[str, Any]] = {}
    for e in fri_feed()["entries"]:
        hit = {"level": e["level"], "reports": e["reports"], "name": e["name"]}
        index[hash_upi(e["id"])] = hit
        index[hash_phone(e["phone"])] = hit
    return index


def lookup_fri(raw: str) -> dict[str, Any] | None:
    if not raw.strip():
        return None
    index = _fri_index()
    hit = index.get(hash_upi(normalise_id(raw)))
    if hit:
        return hit
    phone = extract_phone(raw)
    return index.get(hash_phone(phone)) if phone else None
