jest.mock("../src/models/User", () => require("./fakeModel").createFakeModel({ unique: ["email"] }));
jest.mock("../src/models/Dataset", () => require("./fakeModel").createFakeModel());
jest.mock("../src/models/Prediction", () => require("./fakeModel").createFakeModel());
jest.mock("../src/services/mlClient");

const request = require("supertest");
const createApp = require("../src/app");
const User = require("../src/models/User");
const Dataset = require("../src/models/Dataset");
const Prediction = require("../src/models/Prediction");
const mlClient = require("../src/services/mlClient");
const ApiError = require("../src/utils/ApiError");

const app = createApp();

const HEADER =
  "customerID,gender,SeniorCitizen,Partner,Dependents,tenure,PhoneService,MultipleLines,InternetService," +
  "OnlineSecurity,OnlineBackup,DeviceProtection,TechSupport,StreamingTV,StreamingMovies,Contract," +
  "PaperlessBilling,PaymentMethod,MonthlyCharges,TotalCharges";

function row(id, { contract = "Month-to-month", tenure = 3, total = "250.5" } = {}) {
  return `${id},Female,0,Yes,No,${tenure},Yes,No,Fiber optic,No,No,No,No,No,No,${contract},Yes,Electronic check,80.5,${total}`;
}

const csv = (...rows) => Buffer.from([HEADER, ...rows].join("\n"));

// Fake ML service: month-to-month customers are risky.
function fakeScore(c) {
  const p = c.Contract === "Month-to-month" ? 0.8 : 0.1;
  return {
    customerID: c.customerID,
    probability: p,
    label: p >= 0.5 ? "Churn" : "No Churn",
    riskLevel: p >= 0.6 ? "High" : "Low",
    topFactors: [{ feature: "Contract", value: c.Contract, impact: 0.6, effect: "increases churn risk" }],
  };
}

async function signup(email = "a@example.com") {
  const res = await request(app).post("/api/auth/register").send({ email, password: "password123", name: "Test" });
  return res.body.token;
}
const auth = (t) => ({ Authorization: `Bearer ${t}` });

beforeEach(() => {
  User._reset(); Dataset._reset(); Prediction._reset();
  mlClient.predictBatch.mockImplementation(async (cs) => cs.map(fakeScore));
  mlClient.predictOne.mockImplementation(async (c) => fakeScore(c));
  mlClient.health.mockResolvedValue({ status: "ok", modelLoaded: true });
});

describe("auth", () => {
  test("register returns token and hashes the password", async () => {
    const res = await request(app).post("/api/auth/register").send({ email: "A@Example.com", password: "password123" });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe("a@example.com");
    expect(User._all()[0].passwordHash).not.toBe("password123");
  });

  test("duplicate email -> 409, bad email / short password -> 400", async () => {
    await signup();
    expect((await request(app).post("/api/auth/register").send({ email: "a@example.com", password: "password123" })).status).toBe(409);
    expect((await request(app).post("/api/auth/register").send({ email: "nope", password: "password123" })).status).toBe(400);
    expect((await request(app).post("/api/auth/register").send({ email: "b@example.com", password: "short" })).status).toBe(400);
  });

  test("login works; wrong password and unknown user give the same 401", async () => {
    await signup();
    const ok = await request(app).post("/api/auth/login").send({ email: "a@example.com", password: "password123" });
    expect(ok.status).toBe(200);
    const wrong = await request(app).post("/api/auth/login").send({ email: "a@example.com", password: "wrongpass1" });
    const unknown = await request(app).post("/api/auth/login").send({ email: "zzz@example.com", password: "password123" });
    expect(wrong.status).toBe(401);
    expect(unknown.body.error).toBe(wrong.body.error);
  });

  test("protected routes need a valid token", async () => {
    expect((await request(app).get("/api/datasets")).status).toBe(401);
    expect((await request(app).get("/api/datasets").set({ Authorization: "Bearer garbage" })).status).toBe(401);
  });

  test("health is public", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.mlService).toBe("up");
  });
});

describe("upload + dashboard data", () => {
  test("scores valid rows, skips invalid ones, stores summary", async () => {
    const t = await signup();
    const bad = row("BAD-1", { contract: "Weekly" });
    const res = await request(app).post("/api/upload").set(auth(t))
      .attach("file", csv(row("C1"), row("C2", { contract: "Two year" }), row("C3", { total: "" }), bad), "customers.csv");
    expect(res.status).toBe(201);
    const d = res.body.dataset;
    expect(d.rowCount).toBe(4);
    expect(d.scoredCount).toBe(3);
    expect(d.skippedCount).toBe(1);
    expect(d.skippedSample[0]).toMatch(/Row 5.*Contract/);
    expect(d.summary.total).toBe(3);
    expect(d.summary.byRisk.find((r) => r.name === "High").count).toBe(2);
    expect(Prediction._all()).toHaveLength(3);
  });

  test("rejects non-csv, missing file, missing columns, all-invalid rows", async () => {
    const t = await signup();
    expect((await request(app).post("/api/upload").set(auth(t)).attach("file", Buffer.from("x"), "a.txt")).status).toBe(400);
    expect((await request(app).post("/api/upload").set(auth(t))).status).toBe(400);
    const noCols = await request(app).post("/api/upload").set(auth(t)).attach("file", Buffer.from("a,b\n1,2"), "a.csv");
    expect(noCols.status).toBe(400);
    expect(noCols.body.error).toMatch(/missing required columns/);
    const allBad = await request(app).post("/api/upload").set(auth(t)).attach("file", csv(row("X", { contract: "Weekly" })), "a.csv");
    expect(allBad.status).toBe(400);
    expect(allBad.body.details.errors.length).toBe(1);
  });

  test("ML service down -> 502 and nothing is stored", async () => {
    mlClient.predictBatch.mockRejectedValue(new ApiError(502, "ML service is unavailable"));
    const t = await signup();
    const res = await request(app).post("/api/upload").set(auth(t)).attach("file", csv(row("C1")), "a.csv");
    expect(res.status).toBe(502);
    expect(Dataset._all()).toHaveLength(0);
    expect(Prediction._all()).toHaveLength(0);
  });

  async function uploadSample(t) {
    const res = await request(app).post("/api/upload").set(auth(t))
      .attach("file", csv(row("=EVIL"), row("C2", { contract: "Two year" }), row("C3")), "my data.csv");
    return res.body.dataset._id;
  }

  test("list predictions: filter by risk, sort, paginate", async () => {
    const t = await signup();
    const id = await uploadSample(t);
    const high = await request(app).get(`/api/datasets/${id}/predictions?riskLevel=High`).set(auth(t));
    expect(high.body.total).toBe(2);
    expect(high.body.results.every((r) => r.riskLevel === "High")).toBe(true);
    const asc = await request(app).get(`/api/datasets/${id}/predictions?sort=asc&limit=1`).set(auth(t));
    expect(asc.body.results).toHaveLength(1);
    expect(asc.body.results[0].probability).toBe(0.1);
    expect(asc.body.total).toBe(3);
    expect((await request(app).get(`/api/datasets/${id}/predictions?riskLevel=Extreme`).set(auth(t))).status).toBe(400);
  });

  test("export is CSV, highest risk first, formula-injection safe", async () => {
    const t = await signup();
    const id = await uploadSample(t);
    const res = await request(app).get(`/api/datasets/${id}/export`).set(auth(t));
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/csv/);
    expect(res.headers["content-disposition"]).toMatch(/my_data_scored\.csv/);
    const lines = res.text.split("\n");
    expect(lines[0]).toMatch(/^customerID,churnProbability/);
    expect(lines).toHaveLength(4);
    expect(res.text).toContain("'=EVIL");
    expect(lines[3]).toContain("C2"); // lowest risk is last
  });

  test("users cannot see or delete each other's datasets", async () => {
    const t1 = await signup("one@example.com");
    const t2 = await signup("two@example.com");
    const id = await uploadSample(t1);
    expect((await request(app).get(`/api/datasets/${id}`).set(auth(t2))).status).toBe(404);
    expect((await request(app).get(`/api/datasets/${id}/predictions`).set(auth(t2))).status).toBe(404);
    expect((await request(app).delete(`/api/datasets/${id}`).set(auth(t2))).status).toBe(404);
    expect((await request(app).get("/api/datasets").set(auth(t2))).body.datasets).toHaveLength(0);
    expect((await request(app).get(`/api/datasets/${id}`).set(auth(t1))).status).toBe(200);
  });

  test("delete removes dataset and its predictions; bad ids -> 404", async () => {
    const t = await signup();
    const id = await uploadSample(t);
    expect((await request(app).delete(`/api/datasets/${id}`).set(auth(t))).status).toBe(204);
    expect(Dataset._all()).toHaveLength(0);
    expect(Prediction._all()).toHaveLength(0);
    expect((await request(app).get("/api/datasets/not-an-id").set(auth(t))).status).toBe(404);
  });
});

describe("single prediction + history", () => {
  const customer = {
    gender: "Male", SeniorCitizen: 0, Partner: "No", Dependents: "No", tenure: 2, PhoneService: "Yes",
    MultipleLines: "No", InternetService: "Fiber optic", OnlineSecurity: "No", OnlineBackup: "No",
    DeviceProtection: "No", TechSupport: "No", StreamingTV: "No", StreamingMovies: "No",
    Contract: "Month-to-month", PaperlessBilling: "Yes", PaymentMethod: "Electronic check", MonthlyCharges: 90,
  };

  test("predict stores a history entry; invalid input -> 400", async () => {
    const t = await signup();
    const res = await request(app).post("/api/predict").set(auth(t)).send(customer);
    expect(res.status).toBe(200);
    expect(res.body.riskLevel).toBe("High");
    expect(res.body.customerID).toMatch(/^manual-/);

    const hist = await request(app).get("/api/predictions").set(auth(t));
    expect(hist.body.total).toBe(1);

    const bad = await request(app).post("/api/predict").set(auth(t)).send({ ...customer, tenure: -4 });
    expect(bad.status).toBe(400);
    expect(bad.body.details.errors[0]).toMatch(/tenure/);
  });
});
