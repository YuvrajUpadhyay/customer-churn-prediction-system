/**
 * Customer schema. This mirrors the `Customer` model in ml-service/app/main.py,
 * so rows can be checked here and bad rows skipped instead of failing a whole batch.
 */
const YES_NO = ["Yes", "No"];
const YES_NO_NO_INTERNET = ["Yes", "No", "No internet service"];

const CATEGORICAL = {
  gender: ["Male", "Female"],
  Partner: YES_NO,
  Dependents: YES_NO,
  PhoneService: YES_NO,
  MultipleLines: ["Yes", "No", "No phone service"],
  InternetService: ["DSL", "Fiber optic", "No"],
  OnlineSecurity: YES_NO_NO_INTERNET,
  OnlineBackup: YES_NO_NO_INTERNET,
  DeviceProtection: YES_NO_NO_INTERNET,
  TechSupport: YES_NO_NO_INTERNET,
  StreamingTV: YES_NO_NO_INTERNET,
  StreamingMovies: YES_NO_NO_INTERNET,
  Contract: ["Month-to-month", "One year", "Two year"],
  PaperlessBilling: YES_NO,
  PaymentMethod: [
    "Electronic check",
    "Mailed check",
    "Bank transfer (automatic)",
    "Credit card (automatic)",
  ],
};

const NUMERIC = ["tenure", "MonthlyCharges"]; // required numbers
const OPTIONAL_NUMERIC = ["TotalCharges"]; // may be blank
const BINARY = ["SeniorCitizen"]; // 0 or 1

const REQUIRED_COLUMNS = [...Object.keys(CATEGORICAL), ...NUMERIC, ...BINARY];

module.exports = { CATEGORICAL, NUMERIC, OPTIONAL_NUMERIC, BINARY, REQUIRED_COLUMNS };
