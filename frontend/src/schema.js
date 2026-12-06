// Mirrors backend/src/services/schema.js and the FastAPI Customer model.
const YN = ["Yes", "No"];
const YN_NI = ["Yes", "No", "No internet service"];

export const SELECT_FIELDS = [
  ["gender", ["Male", "Female"]],
  ["Partner", YN],
  ["Dependents", YN],
  ["PhoneService", YN],
  ["MultipleLines", ["Yes", "No", "No phone service"]],
  ["InternetService", ["DSL", "Fiber optic", "No"]],
  ["OnlineSecurity", YN_NI],
  ["OnlineBackup", YN_NI],
  ["DeviceProtection", YN_NI],
  ["TechSupport", YN_NI],
  ["StreamingTV", YN_NI],
  ["StreamingMovies", YN_NI],
  ["Contract", ["Month-to-month", "One year", "Two year"]],
  ["PaperlessBilling", YN],
  ["PaymentMethod", ["Electronic check", "Mailed check", "Bank transfer (automatic)", "Credit card (automatic)"]],
];

export const NUMBER_FIELDS = [
  ["tenure", "Tenure (months)", 0],
  ["MonthlyCharges", "Monthly charges", 0],
];

export const DEFAULT_CUSTOMER = {
  gender: "Female", SeniorCitizen: "0", Partner: "No", Dependents: "No", tenure: "2",
  PhoneService: "Yes", MultipleLines: "No", InternetService: "Fiber optic",
  OnlineSecurity: "No", OnlineBackup: "No", DeviceProtection: "No", TechSupport: "No",
  StreamingTV: "No", StreamingMovies: "No", Contract: "Month-to-month", PaperlessBilling: "Yes",
  PaymentMethod: "Electronic check", MonthlyCharges: "85", TotalCharges: "",
};
