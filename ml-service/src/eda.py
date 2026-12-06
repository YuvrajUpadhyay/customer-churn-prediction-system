"""Exploratory data analysis. Prints a summary and saves figures to reports/figures.

Run from the ml-service folder:
    python -m src.eda
"""
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

from . import config
from .preprocessing import load_data


def main() -> None:
    config.FIGURES_DIR.mkdir(parents=True, exist_ok=True)
    df = load_data()
    print("Shape:", df.shape)
    print("\nColumn types:\n", df.dtypes)

    # TotalCharges is text in the raw file; blanks are really missing values.
    total = pd.to_numeric(df["TotalCharges"], errors="coerce")
    print("\nBlank/missing TotalCharges:", int(total.isna().sum()),
          "(all have tenure =", df.loc[total.isna(), "tenure"].unique().tolist(), ")")
    print("Duplicate customerIDs:", int(df[config.ID_COL].duplicated().sum()))

    churn = df[config.TARGET].map({"Yes": 1, "No": 0})
    print(f"\nChurn rate: {churn.mean():.1%}  ({int(churn.sum())} of {len(df)} customers)")

    # Churn rate by category -> tells us which features matter
    for col in ["Contract", "InternetService", "PaymentMethod", "TechSupport", "SeniorCitizen"]:
        print(f"\nChurn rate by {col}:")
        print((churn.groupby(df[col]).mean() * 100).round(1).sort_values(ascending=False).to_string())

    fig, axes = plt.subplots(2, 2, figsize=(11, 8))
    (churn.groupby(df["Contract"]).mean() * 100).plot.bar(ax=axes[0, 0], color="#2E5B8A", rot=0)
    axes[0, 0].set_title("Churn rate (%) by contract type")
    (churn.groupby(df["InternetService"]).mean() * 100).plot.bar(ax=axes[0, 1], color="#2E5B8A", rot=0)
    axes[0, 1].set_title("Churn rate (%) by internet service")
    bins = pd.cut(df["tenure"], [-1, 6, 12, 24, 48, 72],
                  labels=["0-6", "7-12", "13-24", "25-48", "49-72"])
    (churn.groupby(bins, observed=True).mean() * 100).plot.bar(ax=axes[1, 0], color="#2E5B8A", rot=0)
    axes[1, 0].set_title("Churn rate (%) by tenure (months)")
    df.boxplot(column="MonthlyCharges", by=config.TARGET, ax=axes[1, 1])
    axes[1, 1].set_title("Monthly charges: stayed vs churned")
    fig.suptitle("")
    fig.tight_layout()
    fig.savefig(config.FIGURES_DIR / "eda_churn_drivers.png", dpi=150)
    print("\nSaved:", config.FIGURES_DIR / "eda_churn_drivers.png")


if __name__ == "__main__":
    main()
