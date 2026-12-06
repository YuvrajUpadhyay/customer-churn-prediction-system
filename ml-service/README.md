# ML service (Python)

Data prep, model training/comparison, SHAP explanations and the FastAPI prediction API.

## Setup

```bash
cd ml-service
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

Download **Telco-Customer-Churn.csv** from Kaggle
(https://www.kaggle.com/datasets/blastchar/telco-customer-churn) and place it in `data/`.

## Run, in this order

```bash
python -m src.eda      # prints dataset summary, saves reports/figures/eda_churn_drivers.png
python -m src.train    # trains 3 models, picks the best, saves models/churn_model.joblib + metrics
pytest -q              # unit + API tests (no dataset needed)
uvicorn app.main:app --reload --port 8000   # API docs at http://localhost:8000/docs
```

## How it works

| File | What it does |
|------|--------------|
| `src/config.py` | Paths, column groups, constants |
| `src/preprocessing.py` | Cleans data (blank `TotalCharges`), scales numbers, one-hot encodes categories |
| `src/train.py` | Stratified 80/20 split, class weights for imbalance, grid search with 5-fold CV for Logistic Regression / Random Forest / XGBoost; best model chosen on **CV ROC-AUC** (not the test set) |
| `src/explain.py` | SHAP values, summed back to the original columns, top-3 factors per customer |
| `src/predictor.py` | Loads the saved model, returns probability + label + risk level + top factors |
| `app/main.py` | FastAPI endpoints with input validation |

## Example

```bash
curl -X POST http://localhost:8000/predict -H "Content-Type: application/json" -d '{
  "gender":"Female","SeniorCitizen":0,"Partner":"No","Dependents":"No","tenure":2,
  "PhoneService":"Yes","MultipleLines":"No","InternetService":"Fiber optic",
  "OnlineSecurity":"No","OnlineBackup":"No","DeviceProtection":"No","TechSupport":"No",
  "StreamingTV":"No","StreamingMovies":"No","Contract":"Month-to-month",
  "PaperlessBilling":"Yes","PaymentMethod":"Electronic check","MonthlyCharges":85.0}'
```
