"""Trains the scam-message model: TF-IDF (word 1-2 grams + char 3-5 grams) + logistic regression.

Data:
  * UCI SMS Spam Collection (5,574 labelled SMS, CC BY 4.0), downloaded once into app/ml/data/raw/
  * app/ml/data/indian_scam_seed.csv: hand-written Indian UPI / KYC / loan scam and normal messages

Usage:  python -m app.ml.train            (download UCI if missing, train, save)
        python -m app.ml.train --offline  (seed data only, no network)
"""

from __future__ import annotations

import argparse
import csv
import io
import urllib.request
import zipfile
from pathlib import Path

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report
from sklearn.model_selection import train_test_split
from sklearn.pipeline import FeatureUnion, Pipeline

from app.core.config import ML_DIR

UCI_URL = "https://archive.ics.uci.edu/static/public/228/sms+spam+collection.zip"
RAW_DIR = ML_DIR / "data" / "raw"
SEED = ML_DIR / "data" / "indian_scam_seed.csv"
OUT = ML_DIR / "model" / "scam_model.joblib"


def load_uci() -> list[tuple[str, int]]:
    target = RAW_DIR / "SMSSpamCollection"
    if not target.exists():
        RAW_DIR.mkdir(parents=True, exist_ok=True)
        print(f"Downloading UCI SMS Spam Collection from {UCI_URL}")
        with urllib.request.urlopen(UCI_URL, timeout=60) as resp:  # noqa: S310 (fixed https URL)
            data = resp.read()
        with zipfile.ZipFile(io.BytesIO(data)) as zf:
            target.write_bytes(zf.read("SMSSpamCollection"))
    rows = []
    for line in target.read_text(encoding="utf-8", errors="replace").splitlines():
        label, _, text = line.partition("\t")
        if text:
            rows.append((text, 1 if label == "spam" else 0))
    return rows


def load_seed() -> list[tuple[str, int]]:
    with SEED.open(encoding="utf-8") as f:
        return [(r["text"], int(r["label"])) for r in csv.DictReader(f)]


def build() -> Pipeline:
    features = FeatureUnion(
        [
            ("word", TfidfVectorizer(ngram_range=(1, 2), min_df=1, sublinear_tf=True, lowercase=True)),
            (
                "char",
                TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), min_df=2, sublinear_tf=True, lowercase=True),
            ),
        ]
    )
    clf = LogisticRegression(max_iter=2000, class_weight="balanced", C=4.0)
    return Pipeline([("tfidf", features), ("clf", clf)])


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--offline", action="store_true", help="train on the seed file only")
    args = ap.parse_args()

    seed = load_seed()
    rows = list(seed) if args.offline else load_uci() + seed
    texts, labels = zip(*rows, strict=True)
    print(f"{len(rows)} unique messages ({sum(labels)} scam / spam); the Indian seed is weighted 3x in training")

    # Split first, then up-weight the seed rows, so no copy of a test message is ever trained on.
    seed_set = {t for t, _ in seed}
    x_tr, x_te, y_tr, y_te = train_test_split(texts, labels, test_size=0.2, random_state=42, stratify=labels)
    w_tr = [3.0 if t in seed_set else 1.0 for t in x_tr]
    model = build().fit(x_tr, y_tr, clf__sample_weight=w_tr)
    print("Held-out 20% evaluation:")
    print(classification_report(y_te, model.predict(x_te), target_names=["ham", "scam"], digits=3))

    weights = [3.0 if t in seed_set else 1.0 for t in texts]
    model = build().fit(texts, labels, clf__sample_weight=weights)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, OUT, compress=3)
    print(f"Saved {OUT} ({Path(OUT).stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
