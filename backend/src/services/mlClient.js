const axios = require("axios");
const config = require("../config");
const ApiError = require("../utils/ApiError");

const http = axios.create({ baseURL: config.mlServiceUrl, timeout: 60000 });

/** Turn axios failures into ApiErrors with a sensible status code. */
function wrap(err) {
  if (err.response) {
    if (err.response.status === 422) {
      return new ApiError(422, "ML service rejected the input", err.response.data?.detail);
    }
    if (err.response.status === 503) {
      return new ApiError(503, "ML model is not trained yet");
    }
    return new ApiError(502, `ML service error (${err.response.status})`);
  }
  return new ApiError(502, "ML service is unavailable");
}

async function predictOne(customer) {
  try {
    const { data } = await http.post("/predict", customer);
    return data;
  } catch (e) {
    throw wrap(e);
  }
}

/** Score many customers, in chunks so each request stays small. Keeps input order. */
async function predictBatch(customers) {
  const results = [];
  try {
    for (let i = 0; i < customers.length; i += config.mlChunkSize) {
      const chunk = customers.slice(i, i + config.mlChunkSize);
      const { data } = await http.post("/predict-batch", { customers: chunk });
      results.push(...data.results);
    }
  } catch (e) {
    throw wrap(e);
  }
  return results;
}

async function getMetrics() {
  try {
    const { data } = await http.get("/model/metrics");
    return data;
  } catch (e) {
    throw wrap(e);
  }
}

async function health() {
  try {
    const { data } = await http.get("/health", { timeout: 3000 });
    return data;
  } catch {
    return null;
  }
}

module.exports = { predictOne, predictBatch, getMetrics, health };
