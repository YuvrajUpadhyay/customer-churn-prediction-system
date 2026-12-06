# Backend (Node.js + Express.js + MongoDB)

REST API between the React dashboard and the Python ML service: JWT auth, CSV upload,
prediction history, dashboard aggregates, CSV export.

## Setup

```bash
cd backend
npm install
cp .env.example .env     # then edit JWT_SECRET and MONGODB_URI (MongoDB Atlas free tier works)
npm run dev              # http://localhost:5000
npm test                 # 17 tests, no database needed
```

The ML service must be running too (`uvicorn app.main:app --port 8000` in `ml-service/`).
`GET /api/health` tells you whether the backend can reach it.

## Endpoints

All routes except `/api/auth/register`, `/api/auth/login` and `/api/health` need `Authorization: Bearer <token>`.

| Method | URL | Purpose |
|--------|-----|---------|
| POST | `/api/auth/register` | Create account `{name?, email, password>=8}` -> token |
| POST | `/api/auth/login` | Login -> token |
| GET | `/api/auth/me` | Current user |
| POST | `/api/upload` | Multipart field `file` (.csv, <= 5 MB, <= 10,000 rows). Scores every valid row, skips and reports invalid ones |
| POST | `/api/predict` | Score one customer (JSON body) |
| GET | `/api/datasets` | Your uploads, newest first |
| GET | `/api/datasets/:id` | One upload with `summary` (counts by risk, contract, tenure, internet service, payment method) |
| GET | `/api/datasets/:id/predictions?riskLevel=High&sort=desc&page=1&limit=50` | Scored customers |
| GET | `/api/datasets/:id/export` | Download scored CSV |
| DELETE | `/api/datasets/:id` | Delete an upload and its predictions |
| GET | `/api/predictions` | History across uploads and single predictions |
| GET | `/api/model/metrics` | Model evaluation metrics (from the ML service) |
| GET | `/api/health` | Backend + ML service status |

## Structure

```
src/
  app.js, server.js, config.js
  models/        User, Dataset, Prediction (Mongoose)
  routes/        auth.js, data.js, health.js
  services/      csv.js (parse + validate), mlClient.js (calls FastAPI), summary.js, schema.js
  middleware/    auth.js (JWT), errorHandler.js
tests/           jest + supertest, with an in-memory fake instead of MongoDB
```

## Required CSV columns

`gender, SeniorCitizen, Partner, Dependents, tenure, PhoneService, MultipleLines, InternetService,
OnlineSecurity, OnlineBackup, DeviceProtection, TechSupport, StreamingTV, StreamingMovies, Contract,
PaperlessBilling, PaymentMethod, MonthlyCharges` (+ optional `customerID`, `TotalCharges`) -- the same
columns as the Kaggle Telco dataset.
