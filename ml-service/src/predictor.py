"""Loads the trained artifact and turns raw customer records into predictions."""
from __future__ import annotations

from pathlib import Path

import joblib
import pandas as pd

from . import config
from .explain import build_explainer, top_factors
from .preprocessing import clean_features


def risk_level(p: float) -> str:
    if p >= config.RISK_HIGH:
        return "High"
    if p >= config.RISK_MEDIUM:
        return "Medium"
    return "Low"


class Predictor:
    def __init__(self, model_path: str | Path | None = None):
        path = Path(model_path or config.MODELS_DIR / config.MODEL_FILENAME)
        artifact = joblib.load(path)
        self.pipeline = artifact["pipeline"]
        self.model_name = artifact["model_name"]
        self.explainer = build_explainer(self.pipeline, artifact["background"])

    def predict(self, records: list[dict], top_k: int = 3) -> list[dict]:
        raw = pd.DataFrame(records)
        ids = raw["customerID"].tolist() if "customerID" in raw else [None] * len(raw)
        X = clean_features(raw)
        proba = self.pipeline.predict_proba(X)[:, 1]
        factors = top_factors(self.pipeline, self.explainer, X, top_k)
        return [
            {
                "customerID": ids[i],
                "probability": round(float(p), 4),
                "label": "Churn" if p >= 0.5 else "No Churn",
                "riskLevel": risk_level(float(p)),
                "topFactors": factors[i],
            }
            for i, p in enumerate(proba)
        ]
