const mongoose = require("mongoose");
const config = require("./config");
const createApp = require("./app");

async function main() {
  if (!config.jwtSecret || config.jwtSecret.length < 16) {
    throw new Error("Set JWT_SECRET (at least 16 characters) in backend/.env");
  }
  await mongoose.connect(config.mongoUri);
  console.log("MongoDB connected");
  createApp().listen(config.port, () => {
    console.log(`API listening on http://localhost:${config.port}`);
  });
}

main().catch((err) => {
  console.error("Startup failed:", err.message);
  process.exit(1);
});
