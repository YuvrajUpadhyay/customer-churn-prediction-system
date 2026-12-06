const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const config = require("./config");
const requireAuth = require("./middleware/auth");
const errorHandler = require("./middleware/errorHandler");

function createApp() {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: config.clientOrigin }));
  app.use(express.json({ limit: "1mb" }));

  app.use("/api/auth", require("./routes/auth"));
  app.use("/api", require("./routes/health"));
  app.use("/api", requireAuth, require("./routes/data"));

  app.use((_req, res) => res.status(404).json({ error: "Not found" }));
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
