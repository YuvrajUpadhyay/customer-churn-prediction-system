const { normalizeCustomer, parseCustomersCsv } = require("../src/services/csv");
const { buildSummary } = require("../src/services/summary");

test("normalizeCustomer converts types and treats blank TotalCharges as null", () => {
  const { customer, errors } = normalizeCustomer({
    gender: "Male", SeniorCitizen: "1", Partner: "Yes", Dependents: "No", tenure: "12", PhoneService: "Yes",
    MultipleLines: "No", InternetService: "DSL", OnlineSecurity: "Yes", OnlineBackup: "No", DeviceProtection: "No",
    TechSupport: "Yes", StreamingTV: "No", StreamingMovies: "No", Contract: "One year", PaperlessBilling: "No",
    PaymentMethod: "Mailed check", MonthlyCharges: "55.2", TotalCharges: " ",
  });
  expect(errors).toEqual([]);
  expect(customer.tenure).toBe(12);
  expect(customer.SeniorCitizen).toBe(1);
  expect(customer.TotalCharges).toBeNull();
});

test("normalizeCustomer reports every bad field", () => {
  const { errors } = normalizeCustomer({ gender: "X", tenure: "abc" });
  expect(errors.some((e) => e.startsWith("gender"))).toBe(true);
  expect(errors.some((e) => e.startsWith("tenure"))).toBe(true);
});

test("parseCustomersCsv handles BOM and padded headers", () => {
  const header = "\uFEFFcustomerID , gender,SeniorCitizen,Partner,Dependents,tenure,PhoneService,MultipleLines,InternetService,OnlineSecurity,OnlineBackup,DeviceProtection,TechSupport,StreamingTV,StreamingMovies,Contract,PaperlessBilling,PaymentMethod,MonthlyCharges,TotalCharges";
  const line = "A1,Male,0,Yes,No,5,Yes,No,DSL,No,No,No,No,No,No,Month-to-month,Yes,Mailed check,40,200";
  const out = parseCustomersCsv(Buffer.from(`${header}\n${line}\n`));
  expect(out.customers).toHaveLength(1);
  expect(out.customers[0].customerID).toBe("A1");
});

test("buildSummary groups by contract and tenure bucket", () => {
  const rows = [
    { probability: 0.9, label: "Churn", riskLevel: "High", input: { Contract: "Month-to-month", tenure: 2, InternetService: "DSL", PaymentMethod: "Mailed check" } },
    { probability: 0.1, label: "No Churn", riskLevel: "Low", input: { Contract: "Two year", tenure: 60, InternetService: "DSL", PaymentMethod: "Mailed check" } },
  ];
  const s = buildSummary(rows);
  expect(s.total).toBe(2);
  expect(s.churnRate).toBe(0.5);
  expect(s.byContract[0].name).toBe("Month-to-month");
  expect(s.byTenure.map((t) => t.name)).toEqual(["0-6", "49-72+"]);
  expect(buildSummary([]).total).toBe(0);
});
