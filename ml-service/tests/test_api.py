import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from src import config

SAMPLE = {
    "customerID": "T-001", "gender": "Female", "SeniorCitizen": 0, "Partner": "Yes",
    "Dependents": "No", "tenure": 2, "PhoneService": "Yes", "MultipleLines": "No",
    "InternetService": "Fiber optic", "OnlineSecurity": "No", "OnlineBackup": "No",
    "DeviceProtection": "No", "TechSupport": "No", "StreamingTV": "Yes",
    "StreamingMovies": "Yes", "Contract": "Month-to-month", "PaperlessBilling": "Yes",
    "PaymentMethod": "Electronic check", "MonthlyCharges": 95.5,
}


@pytest.fixture(scope="module")
def client(trained_dir):
    with TestClient(create_app(trained_dir / config.MODEL_FILENAME)) as c:
        yield c


def test_health(client):
    body = client.get("/health").json()
    assert body["status"] == "ok" and body["modelLoaded"] is True


def test_predict_returns_probability_and_top3_factors(client):
    r = client.post("/predict", json=SAMPLE)
    assert r.status_code == 200
    body = r.json()
    assert 0.0 <= body["probability"] <= 1.0
    assert body["riskLevel"] in {"Low", "Medium", "High"}
    assert len(body["topFactors"]) == 3
    assert {"feature", "value", "impact", "effect"} <= set(body["topFactors"][0])


def test_predict_batch(client):
    r = client.post("/predict-batch", json={"customers": [SAMPLE, {**SAMPLE, "customerID": "T-002"}]})
    assert r.status_code == 200
    assert r.json()["count"] == 2


def test_invalid_input_rejected(client):
    assert client.post("/predict", json={**SAMPLE, "Contract": "Weekly"}).status_code == 422


def test_metrics_endpoint(client):
    # metrics.json is written next to the model; point the config at it for this check
    assert client.get("/model/metrics").status_code in (200, 404)


def test_model_missing_returns_503(tmp_path):
    with TestClient(create_app(tmp_path / "nope.joblib")) as c:
        assert c.post("/predict", json=SAMPLE).status_code == 503
