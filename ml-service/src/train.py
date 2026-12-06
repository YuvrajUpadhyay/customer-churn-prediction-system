"""Train, compare and save the churn models.

Run from the ml-service folder:
    python -m src.train
"""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    ConfusionMatrixDisplay, RocCurveDisplay, accuracy_score, confusion_matrix,
    f1_score, precision_score, recall_score, roc_auc_score,
)
from sklearn.model_selection import GridSearchCV, StratifiedKFold, train_test_split
from sklearn.pipeline import Pipeline
from xgboost import XGBClassifier

from . import config
from .preprocessing import build_preprocessor, clean_data, load_data


def get_candidates(pos_weight: float, fast: bool = False) -> dict:
    """Candidate models + hyper-parameter grids. Class imbalance (~26% churn)
    is handled with class weights instead of resampling."""
    rs = config.RANDOM_STATE
    if fast:  # tiny settings, used by the unit tests
        return {
            "Logistic Regression": (
                LogisticRegression(max_iter=500, class_weight="balanced", random_state=rs), {}),
            "Random Forest": (
                RandomForestClassifier(n_estimators=30, class_weight="balanced_subsample",
                                       random_state=rs, n_jobs=-1), {}),
            "XGBoost": (
                XGBClassifier(n_estimators=30, max_depth=3, scale_pos_weight=pos_weight,
                              eval_metric="logloss", random_state=rs, n_jobs=1), {}),
        }
    return {
        "Logistic Regression": (
            LogisticRegression(max_iter=1000, class_weight="balanced", random_state=rs),
            {"clf__C": [0.1, 1, 10]},
        ),
        "Random Forest": (
            RandomForestClassifier(class_weight="balanced_subsample", random_state=rs, n_jobs=-1),
            {"clf__n_estimators": [200, 400], "clf__max_depth": [6, 10, None],
             "clf__min_samples_leaf": [1, 5]},
        ),
        "XGBoost": (
            XGBClassifier(scale_pos_weight=pos_weight, eval_metric="logloss",
                          random_state=rs, n_jobs=-1),
            {"clf__n_estimators": [200, 400], "clf__max_depth": [3, 5],
             "clf__learning_rate": [0.05, 0.1]},
        ),
    }


def evaluate(pipeline, X_test, y_test) -> dict:
    proba = pipeline.predict_proba(X_test)[:, 1]
    pred = (proba >= 0.5).astype(int)
    return {
        "accuracy": round(accuracy_score(y_test, pred), 4),
        "precision": round(precision_score(y_test, pred), 4),
        "recall": round(recall_score(y_test, pred), 4),
        "f1": round(f1_score(y_test, pred), 4),
        "roc_auc": round(roc_auc_score(y_test, proba), 4),
        "confusion_matrix": confusion_matrix(y_test, pred).tolist(),  # [[TN, FP], [FN, TP]]
    }


def _save_plots(name, pipeline, X_test, y_test, figures_dir: Path) -> None:
    figures_dir.mkdir(parents=True, exist_ok=True)
    fig, ax = plt.subplots(figsize=(5, 4))
    ConfusionMatrixDisplay.from_estimator(
        pipeline, X_test, y_test, display_labels=["Stay", "Churn"], cmap="Blues", ax=ax)
    ax.set_title(f"Confusion matrix — {name}")
    fig.tight_layout()
    fig.savefig(figures_dir / "confusion_matrix.png", dpi=150)
    plt.close(fig)

    fig, ax = plt.subplots(figsize=(5, 4))
    RocCurveDisplay.from_estimator(pipeline, X_test, y_test, ax=ax, name=name)
    ax.plot([0, 1], [0, 1], "k--", lw=1)
    ax.set_title("ROC curve (test set)")
    fig.tight_layout()
    fig.savefig(figures_dir / "roc_curve.png", dpi=150)
    plt.close(fig)


def run(df=None, fast: bool = False, models_dir=None, reports_dir=None,
        save_plots: bool = True, verbose: bool = True) -> dict:
    """Full training run. Returns the metrics dictionary that is also saved to disk."""
    models_dir = Path(models_dir or config.MODELS_DIR)
    reports_dir = Path(reports_dir or config.REPORTS_DIR)
    models_dir.mkdir(parents=True, exist_ok=True)
    reports_dir.mkdir(parents=True, exist_ok=True)

    df = load_data() if df is None else df
    X, y = clean_data(df)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=config.TEST_SIZE, stratify=y, random_state=config.RANDOM_STATE)

    pos_weight = float((y_train == 0).sum() / (y_train == 1).sum())
    cv = StratifiedKFold(n_splits=3 if fast else 5, shuffle=True, random_state=config.RANDOM_STATE)

    results, fitted = {}, {}
    for name, (clf, grid) in get_candidates(pos_weight, fast).items():
        pipe = Pipeline([("prep", build_preprocessor()), ("clf", clf)])
        search = GridSearchCV(pipe, grid or {"clf": [clf]}, scoring="roc_auc", cv=cv, n_jobs=1)
        search.fit(X_train, y_train)
        best = search.best_estimator_
        metrics = evaluate(best, X_test, y_test)
        metrics["cv_roc_auc"] = round(float(search.best_score_), 4)
        metrics["best_params"] = {k.replace("clf__", ""): v for k, v in search.best_params_.items()
                                  if k != "clf"}
        results[name], fitted[name] = metrics, best
        if verbose:
            print(f"{name:20s} CV AUC={metrics['cv_roc_auc']:.3f} | test: "
                  f"acc={metrics['accuracy']:.3f} prec={metrics['precision']:.3f} "
                  f"rec={metrics['recall']:.3f} f1={metrics['f1']:.3f} auc={metrics['roc_auc']:.3f}")

    # Choose the winner on cross-validated ROC-AUC (not on the test set -> no leakage).
    best_name = max(results, key=lambda n: results[n]["cv_roc_auc"])
    best_pipe = fitted[best_name]

    rng = np.random.RandomState(config.RANDOM_STATE)
    idx = rng.choice(len(X_train), size=min(100, len(X_train)), replace=False)
    background = best_pipe.named_steps["prep"].transform(X_train.iloc[idx])

    artifact = {"pipeline": best_pipe, "model_name": best_name, "background": background}
    joblib.dump(artifact, models_dir / config.MODEL_FILENAME)

    summary = {
        "best_model": best_name,
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "n_rows": int(len(X)),
        "churn_rate": round(float(y.mean()), 4),
        "test_size": config.TEST_SIZE,
        "models": results,
    }
    (models_dir / config.METRICS_FILENAME).write_text(json.dumps(summary, indent=2))
    (reports_dir / config.METRICS_FILENAME).write_text(json.dumps(summary, indent=2))

    if save_plots:
        _save_plots(best_name, best_pipe, X_test, y_test, reports_dir / "figures")
    if verbose:
        print(f"\nBest model: {best_name}  (saved to {models_dir / config.MODEL_FILENAME})")
    return summary


if __name__ == "__main__":
    run()
