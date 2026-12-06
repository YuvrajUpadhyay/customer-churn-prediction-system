import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import App from "../src/App.jsx";
import { AuthProvider } from "../src/auth.jsx";
import DatasetDetail from "../src/pages/DatasetDetail.jsx";
import { pct, prettyFeature } from "../src/format";

const json = (body, status = 200) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body), blob: () => Promise.resolve(new Blob([""])) });

function mockFetch(routes) {
  globalThis.fetch = vi.fn((url, opts = {}) => {
    const path = new URL(url).pathname.replace(/^\/api/, "");
    const key = `${opts.method || "GET"} ${path}`;
    const handler = routes[key];
    if (!handler) return json({ error: `unmocked ${key}` }, 404);
    return json(...[].concat(handler(opts)));
  });
}

const renderApp = (path = "/") =>
  render(<MemoryRouter initialEntries={[path]}><AuthProvider><App /></AuthProvider></MemoryRouter>);

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());

describe("format helpers", () => {
  test("pct and prettyFeature", () => {
    expect(pct(0.1234, 1)).toBe("12.3%");
    expect(prettyFeature("MonthlyCharges")).toBe("Monthly Charges");
  });
});

describe("auth flow", () => {
  test("redirects to login when logged out", () => {
    renderApp("/predict");
    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
  });

  test("login stores token and shows the datasets page", async () => {
    mockFetch({
      "POST /auth/login": () => [{ token: "tok", user: { id: "1", name: "Yuvraj", email: "y@x.com" } }],
      "GET /datasets": () => [{ datasets: [] }],
    });
    renderApp("/login");
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "y@x.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password123" } });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByText("Customer datasets")).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBe("tok");
    expect(screen.getByText("No uploads yet. Upload your first CSV above.")).toBeInTheDocument();
  });

  test("shows the server error on a bad login", async () => {
    mockFetch({ "POST /auth/login": () => [{ error: "Invalid email or password" }, 401] });
    renderApp("/login");
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "y@x.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrong" } });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
  });
});

describe("logged-in pages", () => {
  beforeEach(() => localStorage.setItem("token", "tok"));
  const me = () => [{ user: { id: "1", name: "Yuvraj", email: "y@x.com" } }];

  test("predict page shows probability, risk and top reasons", async () => {
    mockFetch({
      "GET /auth/me": me,
      "POST /predict": () => [{
        probability: 0.8912, riskLevel: "High", label: "Churn",
        topFactors: [{ feature: "Contract", value: "Month-to-month", impact: 0.7, effect: "increases churn risk" }],
      }],
    });
    renderApp("/predict");
    fireEvent.click(await screen.findByRole("button", { name: "Predict churn risk" }));
    const result = await screen.findByTestId("result");
    expect(result).toHaveTextContent("89.1%");
    expect(result).toHaveTextContent("High");
    expect(result).toHaveTextContent("Contract");
    const sent = JSON.parse(globalThis.fetch.mock.calls.find(([u]) => u.endsWith("/predict"))[1].body);
    expect(sent.Contract).toBe("Month-to-month");
  });

  test("model page lists all models and marks the best", async () => {
    const m = { cv_roc_auc: 0.846, accuracy: 0.74, precision: 0.5, recall: 0.78, f1: 0.61, roc_auc: 0.84 };
    mockFetch({
      "GET /auth/me": me,
      "GET /model/metrics": () => [{ best_model: "XGBoost", n_rows: 7043, churn_rate: 0.265, models: { "Logistic Regression": m, XGBoost: m } }],
    });
    renderApp("/model");
    expect(await screen.findByText("XGBoost ★")).toBeInTheDocument();
    expect(screen.getByText("Logistic Regression")).toBeInTheDocument();
  });

  test("dataset detail shows KPIs, skipped-row warning and expandable reasons", async () => {
    const summary = {
      total: 2, churnCount: 1, churnRate: 0.5, avgProbability: 0.45,
      byRisk: [{ name: "High", count: 1 }, { name: "Medium", count: 0 }, { name: "Low", count: 1 }],
      byContract: [{ name: "Month-to-month", count: 1, avgProbability: 0.8, highRiskCount: 1 }],
      byTenure: [{ name: "0-6", count: 1, avgProbability: 0.8, highRiskCount: 1 }],
      byInternetService: [{ name: "DSL", count: 2, avgProbability: 0.45, highRiskCount: 1 }],
    };
    mockFetch({
      "GET /auth/me": me,
      "GET /datasets/abc": () => [{ dataset: { _id: "abc", filename: "cust.csv", scoredCount: 2, skippedCount: 1, skippedSample: ["Row 4: tenure: must be a number >= 0"], summary } }],
      "GET /datasets/abc/predictions": () => [{ total: 1, results: [{
        _id: "p1", customerId: "C-100", probability: 0.8, riskLevel: "High",
        topFactors: [{ feature: "tenure", value: 1, impact: 0.5, effect: "increases churn risk" }],
      }] }],
    });
    render(
      <MemoryRouter initialEntries={["/datasets/abc"]}>
        <AuthProvider><Routes><Route path="/datasets/:id" element={<DatasetDetail />} /></Routes></AuthProvider>
      </MemoryRouter>
    );
    expect(await screen.findByText("cust.csv")).toBeInTheDocument();
    expect(screen.getByText(/1 row\(s\) were skipped/)).toBeInTheDocument();
    expect(screen.getByText("50.0%")).toBeInTheDocument(); // predicted churn KPI
    fireEvent.click(await screen.findByText("C-100"));
    expect(await screen.findByText("Why this score?")).toBeInTheDocument();
  });

  test("a 401 from the API logs the user out", async () => {
    mockFetch({ "GET /auth/me": () => [{ error: "Invalid or expired token" }, 401] });
    renderApp("/");
    expect(await screen.findByRole("button", { name: "Log in" })).toBeInTheDocument();
    await waitFor(() => expect(localStorage.getItem("token")).toBeNull());
  });
});
