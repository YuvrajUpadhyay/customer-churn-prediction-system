const multer = require("multer");

module.exports = function errorHandler(err, _req, res, _next) {
  if (err instanceof multer.MulterError) {
    const msg = err.code === "LIMIT_FILE_SIZE" ? "File too large (max 5 MB)" : err.message;
    return res.status(400).json({ error: msg });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON body" });
  }
  const status = err.status || 500;
  if (!err.status) console.error(err); // log only unexpected crashes
  res.status(status).json({
    error: status >= 500 && !err.status ? "Internal server error" : err.message,
    ...(err.details ? { details: err.details } : {}),
  });
};
