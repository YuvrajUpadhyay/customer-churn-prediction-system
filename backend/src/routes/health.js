const express = require("express");
const mlClient = require("../services/mlClient");

const router = express.Router();

router.get("/health", async (_req, res) => {
  const ml = await mlClient.health();
  res.json({
    status: "ok",
    mlService: ml ? "up" : "down",
    modelLoaded: ml ? ml.modelLoaded : false,
  });
});

module.exports = router;
