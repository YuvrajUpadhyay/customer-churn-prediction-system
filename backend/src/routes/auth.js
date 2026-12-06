const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const config = require("../config");
const User = require("../models/User");
const requireAuth = require("../middleware/auth");
const ApiError = require("../utils/ApiError");

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function authResponse(user) {
  const id = String(user._id);
  const token = jwt.sign({ sub: id }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
  return { token, user: { id, name: user.name || "", email: user.email } };
}

router.post("/register", async (req, res) => {
  const { name, email, password } = req.body || {};
  if (typeof email !== "string" || !EMAIL_RE.test(email.trim())) {
    throw new ApiError(400, "A valid email is required");
  }
  if (typeof password !== "string" || password.length < 8) {
    throw new ApiError(400, "Password must be at least 8 characters");
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (await User.findOne({ email: normalizedEmail })) {
    throw new ApiError(409, "An account with this email already exists");
  }
  const passwordHash = await bcrypt.hash(password, 10);
  try {
    const user = await User.create({ name: name?.toString().trim(), email: normalizedEmail, passwordHash });
    res.status(201).json(authResponse(user));
  } catch (e) {
    if (e.code === 11000) throw new ApiError(409, "An account with this email already exists");
    throw e;
  }
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== "string" || typeof password !== "string") {
    throw new ApiError(400, "Email and password are required");
  }
  const user = await User.findOne({ email: email.trim().toLowerCase() });
  // Same message for "no such user" and "wrong password" so emails can't be probed.
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) throw new ApiError(401, "Invalid email or password");
  res.json(authResponse(user));
});

router.get("/me", requireAuth, async (req, res) => {
  const user = await User.findOne({ _id: req.userId });
  if (!user) throw new ApiError(401, "User no longer exists");
  res.json({ user: { id: String(user._id), name: user.name || "", email: user.email } });
});

module.exports = router;
