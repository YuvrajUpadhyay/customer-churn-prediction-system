import { useState } from "react";
import { api } from "../api";
import { pct, prettyFeature } from "../format";
import { DEFAULT_CUSTOMER, NUMBER_FIELDS, SELECT_FIELDS } from "../schema";
import FactorList from "../components/FactorList.jsx";
import RiskBadge from "../components/RiskBadge.jsx";

export default function Predict() {
  const [form, setForm] = useState(DEFAULT_CUSTOMER);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError("");
    setResult(null);
    setBusy(true);
    try {
      setResult(await api.predict(form));
    } catch (err) {
      setError([err.message, ...(err.details?.errors || [])].join(" — "));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Predict one customer</h1>
      <div className="split">
        <form className="card form-grid" onSubmit={submit}>
          {SELECT_FIELDS.map(([name, options]) => (
            <label key={name}>{prettyFeature(name)}
              <select value={form[name]} onChange={set(name)}>
                {options.map((o) => <option key={o}>{o}</option>)}
              </select>
            </label>
          ))}
          <label>Senior citizen
            <select value={form.SeniorCitizen} onChange={set("SeniorCitizen")}>
              <option value="0">No</option><option value="1">Yes</option>
            </select>
          </label>
          {NUMBER_FIELDS.map(([name, label, min]) => (
            <label key={name}>{label}
              <input type="number" min={min} step="any" required value={form[name]} onChange={set(name)} />
            </label>
          ))}
          <label>Total charges (optional)
            <input type="number" min="0" step="any" value={form.TotalCharges} onChange={set("TotalCharges")} />
          </label>
          <button className="btn wide" disabled={busy}>{busy ? "Predicting..." : "Predict churn risk"}</button>
        </form>

        <div>
          {error && <p className="error" role="alert">{error}</p>}
          {result && (
            <div className="card result" data-testid="result">
              <h2>Result</h2>
              <div className="kpi-value">{pct(result.probability, 1)}</div>
              <p>chance this customer churns <RiskBadge level={result.riskLevel} /></p>
              <div className="bar big"><div style={{ width: pct(result.probability) }} /></div>
              <h3>Top reasons</h3>
              <FactorList factors={result.topFactors} />
            </div>
          )}
          {!result && !error && <p className="muted">Fill in the customer details and press predict.</p>}
        </div>
      </div>
    </>
  );
}
