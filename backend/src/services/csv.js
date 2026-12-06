const { parse } = require("csv-parse/sync");
const ApiError = require("../utils/ApiError");
const config = require("../config");
const { CATEGORICAL, NUMERIC, OPTIONAL_NUMERIC, BINARY, REQUIRED_COLUMNS } = require("./schema");

/** Validate + convert one raw object (all strings from CSV, or JSON) into a clean customer. */
function normalizeCustomer(raw) {
  const errors = [];
  const out = {};
  if (raw.customerID !== undefined && String(raw.customerID).trim() !== "") {
    out.customerID = String(raw.customerID).trim();
  }

  for (const [col, allowed] of Object.entries(CATEGORICAL)) {
    const v = raw[col] === undefined ? "" : String(raw[col]).trim();
    if (!allowed.includes(v)) errors.push(`${col}: "${v}" is not one of ${allowed.join(" / ")}`);
    out[col] = v;
  }
  for (const col of BINARY) {
    const v = String(raw[col] ?? "").trim();
    if (v !== "0" && v !== "1") errors.push(`${col}: must be 0 or 1`);
    out[col] = Number(v);
  }
  for (const col of NUMERIC) {
    const v = String(raw[col] ?? "").trim();
    const n = Number(v);
    if (v === "" || !Number.isFinite(n) || n < 0) errors.push(`${col}: must be a number >= 0`);
    out[col] = n;
  }
  for (const col of OPTIONAL_NUMERIC) {
    const v = String(raw[col] ?? "").trim();
    if (v === "") out[col] = null; // the ML service fills this in
    else {
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0) errors.push(`${col}: must be a number >= 0 or blank`);
      out[col] = n;
    }
  }
  return { customer: out, errors };
}

/** Parse an uploaded CSV buffer into valid customers + a list of row errors. */
function parseCustomersCsv(buffer) {
  let records;
  try {
    records = parse(buffer, {
      columns: (header) => header.map((h) => h.trim()),
      skip_empty_lines: true,
      trim: true,
      bom: true,
    });
  } catch (e) {
    throw new ApiError(400, `Could not read CSV: ${e.message}`);
  }
  if (records.length === 0) throw new ApiError(400, "CSV has no data rows");
  if (records.length > config.maxRows) {
    throw new ApiError(400, `CSV has ${records.length} rows; the limit is ${config.maxRows}`);
  }

  const columns = Object.keys(records[0]);
  const missing = REQUIRED_COLUMNS.filter((c) => !columns.includes(c));
  if (missing.length) {
    throw new ApiError(400, `CSV is missing required columns: ${missing.join(", ")}`);
  }

  const customers = [];
  const errors = [];
  records.forEach((raw, i) => {
    const rowNumber = i + 2; // +1 for header, +1 because humans count from 1
    const { customer, errors: rowErrors } = normalizeCustomer(raw);
    if (rowErrors.length) errors.push(`Row ${rowNumber}: ${rowErrors.join("; ")}`);
    else {
      if (!customer.customerID) customer.customerID = `row-${rowNumber - 1}`;
      customers.push(customer);
    }
  });
  return { totalRows: records.length, customers, errors };
}

module.exports = { parseCustomersCsv, normalizeCustomer };
