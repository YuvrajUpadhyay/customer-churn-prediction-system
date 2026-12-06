# Frontend (React + Vite)

Dashboard for ChurnGuard AI: login/register, CSV upload, scored customer list with risk levels,
per-customer reasons, charts by contract / tenure / internet service, single-customer prediction,
and a model-performance page.

## Run

```bash
cd frontend
npm install
cp .env.example .env     # VITE_API_URL points at the Express backend (default http://localhost:5000/api)
npm run dev              # http://localhost:5173
npm test                 # 8 tests (render + API-flow tests with a mocked fetch)
npm run build            # production build in dist/
```

Start the ML service (port 8000) and the backend (port 5000) first.

## Structure

```
src/
  main.jsx, App.jsx        routing + protected routes
  api.js                   all backend calls (adds the JWT, handles 401 -> logout)
  auth.jsx                 login state (React context)
  schema.js, format.js     form options and small helpers
  pages/                   AuthPage, Datasets, DatasetDetail, Predict, Model
  components/              Layout, RiskBadge, FactorList, Charts
tests/                     vitest + React Testing Library
```
