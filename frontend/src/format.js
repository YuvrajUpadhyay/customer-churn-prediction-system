export const pct = (x, digits = 0) => `${(x * 100).toFixed(digits)}%`;

export const RISK_COLORS = { High: "#d64545", Medium: "#e8a33d", Low: "#3fa56b" };

/** "Contract" -> "Contract", "MonthlyCharges" -> "Monthly Charges" */
export function prettyFeature(name) {
  const spaced = name.replace(/([a-z])([A-Z])/g, "$1 $2");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function dateTime(iso) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
