import { prettyFeature } from "../format";

/** Shows the top reasons (SHAP) behind one prediction. */
export default function FactorList({ factors }) {
  if (!factors?.length) return null;
  return (
    <ul className="factors">
      {factors.map((f) => (
        <li key={f.feature} className={f.impact > 0 ? "up" : "down"}>
          <strong>{prettyFeature(f.feature)}</strong> = {String(f.value)}
          <span className="muted"> — {f.effect}</span>
        </li>
      ))}
    </ul>
  );
}
