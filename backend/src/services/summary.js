/** Aggregates over scored rows, shaped for the dashboard charts. */

const RISKS = ["High", "Medium", "Low"];

function groupBy(rows, keyFn) {
  const map = new Map();
  for (const r of rows) {
    const key = keyFn(r);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(r);
  }
  return map;
}

function stats(name, rows) {
  const avg = rows.reduce((s, r) => s + r.probability, 0) / rows.length;
  return {
    name,
    count: rows.length,
    avgProbability: Number(avg.toFixed(4)),
    highRiskCount: rows.filter((r) => r.riskLevel === "High").length,
  };
}

function tenureBucket(t) {
  if (t <= 6) return "0-6";
  if (t <= 12) return "7-12";
  if (t <= 24) return "13-24";
  if (t <= 48) return "25-48";
  return "49-72+";
}
const TENURE_ORDER = ["0-6", "7-12", "13-24", "25-48", "49-72+"];

/** rows: [{ probability, label, riskLevel, input: {...customer} }] */
function buildSummary(rows) {
  const total = rows.length;
  if (total === 0) {
    return { total: 0, churnCount: 0, churnRate: 0, avgProbability: 0, byRisk: [], byContract: [], byTenure: [], byInternetService: [], byPaymentMethod: [] };
  }
  const churnCount = rows.filter((r) => r.label === "Churn").length;
  const avg = rows.reduce((s, r) => s + r.probability, 0) / total;

  const by = (field) =>
    [...groupBy(rows, (r) => r.input?.[field] ?? "Unknown")].map(([k, v]) => stats(k, v))
      .sort((a, b) => b.avgProbability - a.avgProbability);

  const tenureGroups = groupBy(rows, (r) => tenureBucket(r.input?.tenure ?? 0));

  return {
    total,
    churnCount,
    churnRate: Number((churnCount / total).toFixed(4)),
    avgProbability: Number(avg.toFixed(4)),
    byRisk: RISKS.map((name) => ({ name, count: rows.filter((r) => r.riskLevel === name).length })),
    byContract: by("Contract"),
    byTenure: TENURE_ORDER.filter((b) => tenureGroups.has(b)).map((b) => stats(b, tenureGroups.get(b))),
    byInternetService: by("InternetService"),
    byPaymentMethod: by("PaymentMethod"),
  };
}

module.exports = { buildSummary };
