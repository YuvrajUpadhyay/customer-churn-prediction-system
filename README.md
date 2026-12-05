# AI-Powered Customer Churn Prediction System

Full-stack churn prediction platform: upload customer data (or enter one customer), get a
churn probability with the **top reasons** behind it, and explore risk by segment.

**Stack:** React.js · Node.js + Express.js · MongoDB · Python (Pandas, NumPy, scikit-learn, XGBoost, SHAP) · FastAPI · Git/GitHub

## Architecture

```
React (dashboard)  ->  Node/Express API (auth, uploads, history)  ->  FastAPI ML service  ->  trained model + SHAP
                                   |
                               MongoDB
```

## Repository layout

| Folder | Purpose | Status |
|--------|---------|--------|
| `ml-service/` | EDA, preprocessing, training, SHAP, FastAPI prediction API | Baseline working |
| `backend/` | Express API + MongoDB + JWT + CSV upload | Working (tested with a fake DB) |
| `frontend/` | React dashboard (Vite) | Working (tested in a real browser) |

## Baseline results (IBM Telco dataset, 7043 customers, 26.5% churn)

20% stratified hold-out test set. Best model chosen on cross-validated ROC-AUC: **XGBoost**.

| Model | CV ROC-AUC | Accuracy | Precision | Recall | F1 | Test ROC-AUC |
|-------|-----------|----------|-----------|--------|----|--------------|
| Logistic Regression | 0.8462 | 0.7388 | 0.5052 | 0.7834 | 0.6143 | 0.8407 |
| Random Forest | 0.8464 | 0.7665 | 0.543 | 0.7594 | 0.6332 | 0.8419 |
| XGBoost | 0.8471 | 0.7424 | 0.5095 | 0.7914 | 0.6199 | 0.8443 |

Target from the synopsis: ROC-AUC >= 0.80. Recall is high on purpose (class weights), because
missing a customer who is about to leave costs more than a false alarm.

## Quick start

See [`ml-service/README.md`](ml-service/README.md).

## Roadmap

- [x] Week 1: repo setup, dataset study
- [x] Week 2-3: EDA, preprocessing, model comparison, SHAP explanations
- [x] Week 4 (early): FastAPI `/predict` with top-3 factors, tests, CI
- [x] Week 5 (early): Express backend + MongoDB + JWT auth, CSV upload, export
- [x] Week 6 (early): React dashboard
- [ ] Week 7: integration testing + deployment (Vercel / Render / MongoDB Atlas)
- [ ] Week 8: docs, demo, slides

## Author

Yuvraj Upadhyay, GLA University (B.Tech CSE, AI-ML & IoT). Major project, Team 27.
