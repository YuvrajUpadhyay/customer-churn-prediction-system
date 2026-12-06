const mongoose = require("mongoose");

const predictionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    datasetId: { type: mongoose.Schema.Types.ObjectId, ref: "Dataset", default: null }, // null = single manual prediction
    customerId: { type: String, required: true },
    probability: { type: Number, required: true, min: 0, max: 1 },
    label: { type: String, enum: ["Churn", "No Churn"], required: true },
    riskLevel: { type: String, enum: ["Low", "Medium", "High"], required: true },
    topFactors: { type: [mongoose.Schema.Types.Mixed], default: [] },
    input: { type: mongoose.Schema.Types.Mixed }, // the customer attributes that were scored
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

predictionSchema.index({ userId: 1, datasetId: 1 });
predictionSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("Prediction", predictionSchema);
