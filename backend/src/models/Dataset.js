const mongoose = require("mongoose");

// One document per uploaded CSV (metadata only; the scored rows live in Prediction).
const datasetSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    filename: { type: String, required: true },
    rowCount: { type: Number, required: true }, // rows found in the file
    scoredCount: { type: Number, required: true }, // rows successfully scored
    skippedCount: { type: Number, default: 0 }, // rows rejected by validation
    skippedSample: { type: [String], default: [] }, // first few validation errors
    summary: { type: mongoose.Schema.Types.Mixed }, // aggregates used by the dashboard charts
  },
  { timestamps: { createdAt: "uploadedAt", updatedAt: false } }
);

module.exports = mongoose.model("Dataset", datasetSchema);
