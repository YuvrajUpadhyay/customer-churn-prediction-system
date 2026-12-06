/**
 * Tiny in-memory stand-in for a Mongoose model, so route logic can be tested
 * without a running MongoDB. It supports only what the routes use: equality filters,
 * sort / skip / limit / lean, create, insertMany, countDocuments, deleteOne, deleteMany.
 * (It does NOT test real MongoDB queries -- that needs an integration test with a real DB.)
 */
const crypto = require("crypto");

function createFakeModel({ unique = [] } = {}) {
  let docs = [];
  let tick = 0;

  const matches = (doc, filter) =>
    Object.entries(filter).every(([k, v]) => String(doc[k]) === String(v));

  class Query {
    constructor(arr, single = false) { this.arr = arr; this.single = single; }
    sort(spec) {
      const [[key, dir]] = Object.entries(spec);
      this.arr = [...this.arr].sort((a, b) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0) * dir);
      return this;
    }
    skip(n) { this.arr = this.arr.slice(n); return this; }
    limit(n) { this.arr = this.arr.slice(0, n); return this; }
    lean() { return this; }
    then(res, rej) {
      const out = this.single ? this.arr[0] ?? null : this.arr;
      return Promise.resolve(out).then(res, rej);
    }
  }

  function add(doc) {
    for (const field of unique) {
      if (docs.some((d) => d[field] === doc[field])) {
        const err = new Error("E11000 duplicate key");
        err.code = 11000;
        throw err;
      }
    }
    tick += 1;
    const created = {
      ...doc,
      _id: crypto.randomBytes(12).toString("hex"),
      createdAt: new Date(1700000000000 + tick * 1000),
      uploadedAt: new Date(1700000000000 + tick * 1000),
    };
    docs.push(created);
    return created;
  }

  return {
    async create(doc) { return add(doc); },
    async insertMany(arr) { return arr.map(add); },
    find: (filter = {}) => new Query(docs.filter((d) => matches(d, filter))),
    findOne: (filter = {}) => new Query(docs.filter((d) => matches(d, filter)), true),
    async countDocuments(filter = {}) { return docs.filter((d) => matches(d, filter)).length; },
    async deleteMany(filter = {}) {
      const before = docs.length;
      docs = docs.filter((d) => !matches(d, filter));
      return { deletedCount: before - docs.length };
    },
    async deleteOne(filter = {}) {
      const i = docs.findIndex((d) => matches(d, filter));
      if (i >= 0) docs.splice(i, 1);
      return { deletedCount: i >= 0 ? 1 : 0 };
    },
    _all: () => docs,
    _reset: () => { docs = []; tick = 0; },
  };
}

module.exports = { createFakeModel };
