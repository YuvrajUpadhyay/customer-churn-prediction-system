"""Data loading, cleaning and the scikit-learn preprocessing pipeline."""
from __future__ import annotations

import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from . import config


def load_data(path=config.DATA_PATH) -> pd.DataFrame:
    """Read the raw Telco churn CSV."""
    return pd.read_csv(path)


def clean_features(df: pd.DataFrame) -> pd.DataFrame:
    """Clean feature columns. Works for training data AND for new customers at
    prediction time (so the exact same logic is used in both places)."""
    df = df.copy()
    df.columns = df.columns.str.strip()

    # TotalCharges is stored as text in the raw file and has blanks (" ") for
    # customers with tenure == 0 (they have not been billed yet).
    df["TotalCharges"] = pd.to_numeric(df["TotalCharges"], errors="coerce")
    df["TotalCharges"] = df["TotalCharges"].fillna(
        df["MonthlyCharges"] * df["tenure"]
    )
    df["SeniorCitizen"] = df["SeniorCitizen"].astype(int)

    return df[config.FEATURE_COLUMNS]


def clean_data(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.Series]:
    """Clean a labelled dataset and return (X, y) with y as 1 = churn, 0 = stay."""
    df = df.copy()
    df.columns = df.columns.str.strip()
    if config.ID_COL in df.columns:
        df = df.drop_duplicates(subset=config.ID_COL)
    y = df[config.TARGET].map({"Yes": 1, "No": 0}).astype(int)
    X = clean_features(df)
    return X.reset_index(drop=True), y.reset_index(drop=True)


def build_preprocessor() -> ColumnTransformer:
    """Scale numeric columns, one-hot encode categorical ones."""
    return ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), config.NUMERIC_FEATURES),
            ("bin", "passthrough", config.BINARY_FEATURES),
            (
                "cat",
                OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                config.CATEGORICAL_FEATURES,
            ),
        ],
        sparse_threshold=0.0,
    )
