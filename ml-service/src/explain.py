"""SHAP-based explanations: which customer attributes push churn risk up or down."""
from __future__ import annotations

import numpy as np
import shap
from sklearn.ensemble import RandomForestClassifier
from xgboost import XGBClassifier

from . import config


def build_explainer(pipeline, background):
    clf = pipeline.named_steps["clf"]
    if isinstance(clf, (RandomForestClassifier, XGBClassifier)):
        return shap.TreeExplainer(clf)
    return shap.LinearExplainer(clf, shap.maskers.Independent(background))


def _positive_class_values(explainer, X) -> np.ndarray:
    sv = explainer.shap_values(X)
    if isinstance(sv, list):  # older shap: one array per class
        sv = sv[1]
    sv = np.asarray(sv)
    if sv.ndim == 3:  # (rows, features, classes)
        sv = sv[:, :, 1]
    return sv


def _original_column(feature_name: str) -> str:
    """Map a transformed feature name (e.g. 'cat__Contract_Month-to-month')
    back to the original input column ('Contract')."""
    kind, _, rest = feature_name.partition("__")
    if kind in ("num", "bin"):
        return rest
    matches = [c for c in config.CATEGORICAL_FEATURES if rest.startswith(c + "_")]
    return max(matches, key=len)


def top_factors(pipeline, explainer, X_raw, top_k: int = 3) -> list[list[dict]]:
    """For every row of X_raw return the top_k original features by |SHAP impact|."""
    X_t = pipeline.named_steps["prep"].transform(X_raw)
    sv = _positive_class_values(explainer, X_t)
    names = pipeline.named_steps["prep"].get_feature_names_out()
    groups: dict[str, list[int]] = {}
    for i, n in enumerate(names):
        groups.setdefault(_original_column(n), []).append(i)

    out = []
    for r in range(len(X_raw)):
        impacts = {col: float(sv[r, idx].sum()) for col, idx in groups.items()}
        ranked = sorted(impacts.items(), key=lambda kv: abs(kv[1]), reverse=True)[:top_k]
        out.append([
            {
                "feature": col,
                "value": X_raw.iloc[r][col].item() if hasattr(X_raw.iloc[r][col], "item")
                else X_raw.iloc[r][col],
                "impact": round(imp, 4),
                "effect": "increases churn risk" if imp > 0 else "decreases churn risk",
            }
            for col, imp in ranked
        ])
    return out
