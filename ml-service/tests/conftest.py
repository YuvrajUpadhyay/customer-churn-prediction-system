import numpy as np
import pandas as pd
import pytest


def make_synthetic_df(n: int = 400, seed: int = 0) -> pd.DataFrame:
    """Small fake dataset with the same columns as the Telco data, so tests
    run without downloading anything."""
    rng = np.random.RandomState(seed)
    yn = lambda: rng.choice(["Yes", "No"], n)
    contract = rng.choice(["Month-to-month", "One year", "Two year"], n, p=[0.55, 0.25, 0.2])
    tenure = rng.randint(0, 73, n)
    monthly = rng.uniform(18, 118, n).round(2)
    p = 0.1 + 0.4 * (contract == "Month-to-month") + 0.2 * (tenure < 12)
    churn = np.where(rng.rand(n) < p, "Yes", "No")
    total = (monthly * tenure).round(2).astype(str)
    total[tenure == 0] = " "  # same quirk as the real file
    return pd.DataFrame({
        "customerID": [f"C{i:04d}" for i in range(n)],
        "gender": rng.choice(["Male", "Female"], n),
        "SeniorCitizen": rng.randint(0, 2, n),
        "Partner": yn(), "Dependents": yn(), "tenure": tenure,
        "PhoneService": yn(),
        "MultipleLines": rng.choice(["Yes", "No", "No phone service"], n),
        "InternetService": rng.choice(["DSL", "Fiber optic", "No"], n),
        "OnlineSecurity": rng.choice(["Yes", "No", "No internet service"], n),
        "OnlineBackup": rng.choice(["Yes", "No", "No internet service"], n),
        "DeviceProtection": rng.choice(["Yes", "No", "No internet service"], n),
        "TechSupport": rng.choice(["Yes", "No", "No internet service"], n),
        "StreamingTV": rng.choice(["Yes", "No", "No internet service"], n),
        "StreamingMovies": rng.choice(["Yes", "No", "No internet service"], n),
        "Contract": contract, "PaperlessBilling": yn(),
        "PaymentMethod": rng.choice(["Electronic check", "Mailed check",
                                     "Bank transfer (automatic)", "Credit card (automatic)"], n),
        "MonthlyCharges": monthly, "TotalCharges": total, "Churn": churn,
    })


@pytest.fixture(scope="session")
def synthetic_df():
    return make_synthetic_df()


@pytest.fixture(scope="session")
def trained_dir(tmp_path_factory, synthetic_df):
    from src import train
    d = tmp_path_factory.mktemp("model")
    train.run(df=synthetic_df, fast=True, models_dir=d, reports_dir=d / "reports",
              save_plots=False, verbose=False)
    return d
