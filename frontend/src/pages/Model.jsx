import { useEffect, useState } from "react";
import { api } from "../api";
import { pct } from "../format";

const COLUMNS = [["cv_roc_auc", "CV ROC-AUC"], ["accuracy", "Accuracy"], ["precision", "Precision"], ["recall", "Recall"], ["f1", "F1"], ["roc_auc", "Test ROC-AUC"]];

export default function Model() {
  const [m, setM] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api.modelMetrics().then(setM).catch((e) => setError(e.message)); }, []);

  if (error) return <p className="error" role="alert">{error}</p>;
  if (!m) return <p className="muted">Loading...</p>;

  return (
    <>
      <h1>Model performance</h1>
      <p>Trained on {m.n_rows} customers ({pct(m.churn_rate, 1)} churned). The best model is chosen on cross-validated ROC-AUC: <strong>{m.best_model}</strong>.</p>
      <div className="card table-wrap">
        <table>
          <thead><tr><th>Model</th>{COLUMNS.map(([, l]) => <th key={l}>{l}</th>)}</tr></thead>
          <tbody>
            {Object.entries(m.models).map(([name, v]) => (
              <tr key={name} className={name === m.best_model ? "best" : ""}>
                <td>{name}{name === m.best_model ? " ★" : ""}</td>
                {COLUMNS.map(([k]) => <td key={k}>{v[k].toFixed(3)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">
        Precision = of the customers flagged as churners, how many really churned. Recall = of the customers who really churned,
        how many we caught. We favour recall: missing a customer who leaves costs more than a needless retention call.
      </p>
    </>
  );
}
