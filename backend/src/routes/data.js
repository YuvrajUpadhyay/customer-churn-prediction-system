const express = require("express");
const multer = require("multer");
const mongoose = require("mongoose");
const config = require("../config");
const Dataset = require("../models/Dataset");
const Prediction = require("../models/Prediction");
const mlClient = require("../services/mlClient");
const { parseCustomersCsv, normalizeCustomer } = require("../services/csv");
const { buildSummary } = require("../services/summary");
const ApiError = require("../utils/ApiError");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!file.originalname.toLowerCase().endsWith(".csv")) {
      return cb(new ApiError(400, "Only .csv files are accepted"));
    }
    cb(null, true);
  },
});

const RISK_LEVELS = ["Low", "Medium", "High"];

function pageParams(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(query.limit, 10) || 50));
  return { page, limit, skip: (page - 1) * limit };
}

async function loadOwnedDataset(req) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, "Dataset not found");
  const dataset = await Dataset.findOne({ _id: id, userId: req.userId });
  if (!dataset) throw new ApiError(404, "Dataset not found");
  return dataset;
}

// --- Upload a CSV, score every valid row, store results ------------------------------
router.post("/upload", upload.single("file"), async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Attach a CSV file in the "file" field');

  const { totalRows, customers, errors } = parseCustomersCsv(req.file.buffer);
  if (customers.length === 0) {
    throw new ApiError(400, "No valid rows found in the CSV", { errors: errors.slice(0, 20) });
  }

  const results = await mlClient.predictBatch(customers);
  if (results.length !== customers.length) throw new ApiError(502, "ML service returned an unexpected number of results");

  const rows = results.map((r, i) => ({ ...r, input: customers[i] }));
  const dataset = await Dataset.create({
    userId: req.userId,
    filename: req.file.originalname,
    rowCount: totalRows,
    scoredCount: customers.length,
    skippedCount: errors.length,
    skippedSample: errors.slice(0, 20),
    summary: buildSummary(rows),
  });

  try {
    await Prediction.insertMany(
      rows.map((r, i) => ({
        userId: req.userId,
        datasetId: dataset._id,
        customerId: customers[i].customerID,
        probability: r.probability,
        label: r.label,
        riskLevel: r.riskLevel,
        topFactors: r.topFactors,
        input: r.input,
      }))
    );
  } catch (e) {
    await Dataset.deleteOne({ _id: dataset._id, userId: req.userId }); // don't leave an empty dataset behind
    throw e;
  }
  res.status(201).json({ dataset });
});

// --- Score a single customer ---------------------------------------------------------------
router.post("/predict", async (req, res) => {
  const { customer, errors } = normalizeCustomer(req.body || {});
  if (errors.length) throw new ApiError(400, "Invalid customer data", { errors });
  if (!customer.customerID) customer.customerID = `manual-${Date.now()}`;

  const result = await mlClient.predictOne(customer);
  const saved = await Prediction.create({
    userId: req.userId,
    datasetId: null,
    customerId: customer.customerID,
    probability: result.probability,
    label: result.label,
    riskLevel: result.riskLevel,
    topFactors: result.topFactors,
    input: customer,
  });
  res.json({ ...result, id: String(saved._id) });
});

// --- Datasets ------------------------------------------------------------------------------------
router.get("/datasets", async (req, res) => {
  const datasets = await Dataset.find({ userId: req.userId }).sort({ uploadedAt: -1 }).lean();
  res.json({ datasets });
});

router.get("/datasets/:id", async (req, res) => {
  res.json({ dataset: await loadOwnedDataset(req) });
});

router.get("/datasets/:id/predictions", async (req, res) => {
  const dataset = await loadOwnedDataset(req);
  const { riskLevel, sort } = req.query;
  if (riskLevel && !RISK_LEVELS.includes(riskLevel)) {
    throw new ApiError(400, `riskLevel must be one of ${RISK_LEVELS.join(", ")}`);
  }
  const filter = { userId: req.userId, datasetId: String(dataset._id), ...(riskLevel ? { riskLevel } : {}) };
  const { page, limit, skip } = pageParams(req.query);
  const direction = sort === "asc" ? 1 : -1;

  const [total, results] = await Promise.all([
    Prediction.countDocuments(filter),
    Prediction.find(filter).sort({ probability: direction }).skip(skip).limit(limit).lean(),
  ]);
  res.json({ page, limit, total, results });
});

function csvCell(value) {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

router.get("/datasets/:id/export", async (req, res) => {
  const dataset = await loadOwnedDataset(req);
  const rows = await Prediction.find({ userId: req.userId, datasetId: String(dataset._id) })
    .sort({ probability: -1 })
    .lean();

  const header = ["customerID", "churnProbability", "prediction", "riskLevel", "topFactor1", "topFactor2", "topFactor3"];
  const lines = [header.join(",")];
  for (const r of rows) {
    const factors = (r.topFactors || []).map((f) => `${f.feature}=${f.value} (${f.effect})`);
    lines.push(
      [r.customerId, r.probability, r.label, r.riskLevel, factors[0], factors[1], factors[2]].map(csvCell).join(",")
    );
  }
  const safeName = dataset.filename.replace(/\.csv$/i, "").replace(/[^\w.-]+/g, "_");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${safeName}_scored.csv"`);
  res.send(lines.join("\n"));
});

router.delete("/datasets/:id", async (req, res) => {
  const dataset = await loadOwnedDataset(req);
  await Prediction.deleteMany({ userId: req.userId, datasetId: String(dataset._id) });
  await Dataset.deleteOne({ _id: dataset._id, userId: req.userId });
  res.status(204).end();
});

// --- History across all datasets + single predictions ------------------------------
router.get("/predictions", async (req, res) => {
  const filter = { userId: req.userId };
  const { page, limit, skip } = pageParams(req.query);
  const [total, results] = await Promise.all([
    Prediction.countDocuments(filter),
    Prediction.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
  ]);
  res.json({ page, limit, total, results });
});

// --- Model evaluation metrics (proxied from the ML service) ---------------------------
router.get("/model/metrics", async (_req, res) => {
  res.json(await mlClient.getMetrics());
});

module.exports = router;
