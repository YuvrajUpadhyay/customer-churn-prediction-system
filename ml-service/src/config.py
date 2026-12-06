"""Central configuration for the ML service (paths, column groups, constants)."""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[1]

DATA_PATH = Path(os.getenv("DATA_PATH", BASE_DIR / "data" / "Telco-Customer-Churn.csv"))
MODELS_DIR = Path(os.getenv("MODELS_DIR", BASE_DIR / "models"))
REPORTS_DIR = BASE_DIR / "reports"
FIGURES_DIR = REPORTS_DIR / "figures"

MODEL_FILENAME = "churn_model.joblib"
METRICS_FILENAME = "metrics.json"

RANDOM_STATE = 42
TEST_SIZE = 0.2

TARGET = "Churn"
ID_COL = "customerID"

NUMERIC_FEATURES = ["tenure", "MonthlyCharges", "TotalCharges"]
BINARY_FEATURES = ["SeniorCitizen"]
CATEGORICAL_FEATURES = [
    "gender", "Partner", "Dependents", "PhoneService", "MultipleLines",
    "InternetService", "OnlineSecurity", "OnlineBackup", "DeviceProtection",
    "TechSupport", "StreamingTV", "StreamingMovies", "Contract",
    "PaperlessBilling", "PaymentMethod",
]
FEATURE_COLUMNS = NUMERIC_FEATURES + BINARY_FEATURES + CATEGORICAL_FEATURES

# Probability cut-offs used to turn a churn probability into a risk band.
RISK_MEDIUM = 0.30
RISK_HIGH = 0.60
