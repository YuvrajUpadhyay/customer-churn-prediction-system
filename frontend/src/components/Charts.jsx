import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RISK_COLORS, pct } from "../format";

function ChartCard({ title, subtitle, children }) {
  return (
    <div className="card chart-card">
      <h3>{title}</h3>
      {subtitle && <p className="muted small">{subtitle}</p>}
      <div className="chart-box">
        <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
      </div>
    </div>
  );
}

export function RiskChart({ data }) {
  return (
    <ChartCard title="Customers by risk level">
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="name" />
        <YAxis allowDecimals={false} />
        <Tooltip />
        <Bar dataKey="count" name="Customers">
          {data.map((d) => <Cell key={d.name} fill={RISK_COLORS[d.name]} />)}
        </Bar>
      </BarChart>
    </ChartCard>
  );
}

export function AvgRiskChart({ title, subtitle, data }) {
  return (
    <ChartCard title={title} subtitle={subtitle}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="name" />
        <YAxis domain={[0, 1]} tickFormatter={(v) => pct(v)} />
        <Tooltip formatter={(v) => pct(v, 1)} />
        <Bar dataKey="avgProbability" name="Avg churn probability" fill="#2E5B8A" />
      </BarChart>
    </ChartCard>
  );
}
