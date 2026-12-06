import { RISK_COLORS } from "../format";

export default function RiskBadge({ level }) {
  return <span className="badge" style={{ background: RISK_COLORS[level] }}>{level}</span>;
}
