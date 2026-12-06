"""FastAPI ML microservice. Called by the Node/Express backend, not by the browser.

Run from the ml-service folder:
    uvicorn app.main:app --reload --port 8000
"""
from __future__ import annotations

import json
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal, Optional

from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, Field

from src import config
from src.predictor import Predictor

YesNo = Literal["Yes", "No"]
YesNoNoInternet = Literal["Yes", "No", "No internet service"]


class Customer(BaseModel):
    customerID: Optional[str] = None
    gender: Literal["Male", "Female"]
    SeniorCitizen: int = Field(ge=0, le=1)
    Partner: YesNo
    Dependents: YesNo
    tenure: int = Field(ge=0)
    PhoneService: YesNo
    MultipleLines: Literal["Yes", "No", "No phone service"]
    InternetService: Literal["DSL", "Fiber optic", "No"]
    OnlineSecurity: YesNoNoInternet
    OnlineBackup: YesNoNoInternet
    DeviceProtection: YesNoNoInternet
    TechSupport: YesNoNoInternet
    StreamingTV: YesNoNoInternet
    StreamingMovies: YesNoNoInternet
    Contract: Literal["Month-to-month", "One year", "Two year"]
    PaperlessBilling: YesNo
    PaymentMethod: Literal[
        "Electronic check", "Mailed check",
        "Bank transfer (automatic)", "Credit card (automatic)",
    ]
    MonthlyCharges: float = Field(ge=0)
    TotalCharges: Optional[float] = Field(default=None, ge=0)


class BatchRequest(BaseModel):
    customers: list[Customer] = Field(min_length=1, max_length=10000)


def create_app(model_path: str | Path | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        try:
            app.state.predictor = Predictor(model_path)
        except FileNotFoundError:
            app.state.predictor = None  # service starts, /predict returns 503
        yield

    app = FastAPI(title="ChurnGuard ML Service", version="1.0.0", lifespan=lifespan)

    def get_predictor(request: Request) -> Predictor:
        predictor = request.app.state.predictor
        if predictor is None:
            raise HTTPException(503, "Model not trained yet. Run: python -m src.train")
        return predictor

    @app.get("/health")
    def health(request: Request):
        p = request.app.state.predictor
        return {"status": "ok", "modelLoaded": p is not None,
                "model": p.model_name if p else None}

    @app.post("/predict")
    def predict(customer: Customer, request: Request):
        return get_predictor(request).predict([customer.model_dump()])[0]

    @app.post("/predict-batch")
    def predict_batch(payload: BatchRequest, request: Request):
        records = [c.model_dump() for c in payload.customers]
        return {"count": len(records), "results": get_predictor(request).predict(records)}

    @app.get("/model/metrics")
    def model_metrics():
        path = config.MODELS_DIR / config.METRICS_FILENAME
        if not path.exists():
            raise HTTPException(404, "No metrics found. Train the model first.")
        return json.loads(path.read_text())

    return app


app = create_app()
