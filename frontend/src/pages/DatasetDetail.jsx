import { Fragment, useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { pct } from "../format";
import { AvgRiskChart, RiskChart } from "../components/Charts.jsx";
import FactorList from "../components/FactorList.jsx";
import RiskBadge from "../components/RiskBadge.jsx";

const PAGE_SIZE = 25;

function Kpi({ label, value, hint }) {
  return (
    <div className="card kpi">
      <div className="kpi-value">{value}</div>
      <div>{label}</div>
      {hint && <div className="muted small">{hint}</div>}
    </div>
  );
}

export default function DatasetDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [dataset, setDataset] = useState(null);
  const [rows, setRows] = useState({ results: [], total: 0 });
  const [riskLevel, setRiskLevel] = useState("");
  const [sort, setSort] = useState("desc");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.dataset(id).then((r) => setDataset(r.dataset)).catch((e) => setError(e.message));
  }, [id]);

  const loadRows = useCallback(() => {
    api.predictions(id, { riskLevel, sort, page, limit: PAGE_SIZE })
      .then(setRows).catch((e) => setError(e.message));
  }, [id, riskLevel, sort, page]);
  useEffect(loadRows, [loadRows]);

  async function download() {
    const blob = await api.exportCsv(id);
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: `${dataset.filename.replace(/\.csv$/i, "")}_scored.csv` });
    a.click();
    URL.revokeObjectURL(url);
  }

  async function remove() {
    if (!window.confirm("Delete this upload and all its predictions?")) return;
    await api.deleteDataset(id);
    navigate("/");
  }

  if (error) return <p className="error" role="alert">{error}</p>;
  if (!dataset) return <p className="muted">Loading...</p>;

  const s = dataset.summary;
  const high = s.byRisk.find((r) => r.name === "High")?.count ?? 0;
  const pages = Math.max(1, Math.ceil(rows.total / PAGE_SIZE));

  return (
    <>
      <p><Link to="/">&larr; All datasets</Link></p>
      <div className="row between">
        <h1>{dataset.filename}</h1>
        <div className="row">
          <button className="btn" onClick={download}>Export scored CSV</button>
          <button className="btn danger" onClick={remove}>Delete</button>
        </div>
      </div>

      {dataset.skippedCount > 0 && (
        <div className="card warn">
          <strong>{dataset.skippedCount} row(s) were skipped</strong> because of invalid values:
          <ul className="small">{dataset.skippedSample.map((m) => <li key={m}>{m}</li>)}</ul>
        </div>
      )}

      <div className="grid kpis">
        <Kpi label="Customers scored" value={dataset.scoredCount} />
        <Kpi label="Predicted to churn" value={pct(s.churnRate, 1)} hint={`${s.churnCount} customers`} />
        <Kpi label="High risk" value={high} hint="probability 60% or more" />
        <Kpi label="Average risk" value={pct(s.avgProbability, 1)} />
      </div>

      <div className="grid charts">
        <RiskChart data={s.byRisk} />
        <AvgRiskChart title="Average churn risk by contract" data={s.byContract} />
        <AvgRiskChart title="Average churn risk by tenure (months)" data={s.byTenure} />
        <AvgRiskChart title="Average churn risk by internet service" data={s.byInternetService} />
      </div>

      <h2>Customers</h2>
      <div className="row filters">
        <label>Risk level
          <select value={riskLevel} onChange={(e) => { setRiskLevel(e.target.value); setPage(1); }}>
            <option value="">All</option><option>High</option><option>Medium</option><option>Low</option>
          </select>
        </label>
        <label>Sort
          <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
            <option value="desc">Highest risk first</option><option value="asc">Lowest risk first</option>
          </select>
        </label>
        <span className="muted">{rows.total} customers</span>
      </div>

      <div className="card table-wrap">
        <table>
          <thead><tr><th>Customer</th><th>Churn probability</th><th>Risk</th><th>Top reason</th></tr></thead>
          <tbody>
            {rows.results.map((r) => (
              <Fragment key={r._id}>
                <tr className="clickable" onClick={() => setOpen(open === r._id ? null : r._id)}>
                  <td>{r.customerId}</td>
                  <td>
                    <div className="bar"><div style={{ width: pct(r.probability) }} /></div>
                    {pct(r.probability, 1)}
                  </td>
                  <td><RiskBadge level={r.riskLevel} /></td>
                  <td>{r.topFactors?.[0] ? `${r.topFactors[0].feature} = ${r.topFactors[0].value}` : "-"}</td>
                </tr>
                {open === r._id && (
                  <tr className="detail"><td colSpan={4}>
                    <strong>Why this score?</strong>
                    <FactorList factors={r.topFactors} />
                  </td></tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <div className="row pager">
        <button className="btn ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page} of {pages}</span>
        <button className="btn ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </>
  );
}
