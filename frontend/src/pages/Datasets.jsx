import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { dateTime } from "../format";

export default function Datasets() {
  const navigate = useNavigate();
  const fileInput = useRef(null);
  const [datasets, setDatasets] = useState(null);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadErrors, setUploadErrors] = useState([]);

  useEffect(() => {
    api.datasets().then((r) => setDatasets(r.datasets)).catch((e) => setError(e.message));
  }, []);

  async function onFile(file) {
    if (!file) return;
    setError("");
    setUploadErrors([]);
    setUploading(true);
    try {
      const { dataset } = await api.upload(file);
      navigate(`/datasets/${dataset._id}`);
    } catch (e) {
      setError(e.message);
      setUploadErrors(e.details?.errors || []);
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <>
      <h1>Customer datasets</h1>
      <div className="card upload"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); onFile(e.dataTransfer.files[0]); }}>
        <p><strong>Upload a customer CSV</strong> to score every customer for churn risk.</p>
        <p className="muted small">Same columns as the Kaggle Telco dataset. Max 5 MB / 10,000 rows.</p>
        <input ref={fileInput} type="file" accept=".csv" hidden onChange={(e) => onFile(e.target.files[0])} />
        <button className="btn" disabled={uploading} onClick={() => fileInput.current.click()}>
          {uploading ? "Scoring customers..." : "Choose CSV file"}
        </button>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {uploadErrors.length > 0 && (
        <ul className="error small">{uploadErrors.map((m) => <li key={m}>{m}</li>)}</ul>
      )}

      <h2>Your uploads</h2>
      {datasets === null && !error && <p className="muted">Loading...</p>}
      {datasets?.length === 0 && <p className="muted">No uploads yet. Upload your first CSV above.</p>}
      {datasets?.length > 0 && (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>File</th><th>Uploaded</th><th>Scored</th><th>Skipped</th><th>High risk</th></tr></thead>
            <tbody>
              {datasets.map((d) => (
                <tr key={d._id}>
                  <td><Link to={`/datasets/${d._id}`}>{d.filename}</Link></td>
                  <td>{dateTime(d.uploadedAt)}</td>
                  <td>{d.scoredCount}</td>
                  <td>{d.skippedCount}</td>
                  <td>{d.summary?.byRisk?.find((r) => r.name === "High")?.count ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
