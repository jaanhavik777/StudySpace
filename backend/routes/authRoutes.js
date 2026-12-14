const express = require("express");
const bcrypt = require("bcryptjs");
const db = require("../db");
const logError = require("../logError");
const { signToken } = require("../tokens");
const router = express.Router();
const passwordCost = 12;

function sendLogin(res, user) {
  const { _id, email, name } = user;
  res.json({ token: signToken(user), user: { _id, email, name } });
}

router.post("/register", async (req, res) => {
  const { name, email, password } = req.body ?? {};
  if (typeof name !== "string" || !name.trim() || typeof email !== "string" || !email.trim() ||
      typeof password !== "string" || !password || bcrypt.truncates(password)) {
    return res.status(400).json({ message: "Enter a name, email, and a password of at most 72 bytes" });
  }

  try {
    const hash = await bcrypt.hash(password, passwordCost);
    const user = await db.one(
      'INSERT INTO users (name, email, "passwordHash") VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING RETURNING _id, email, name',
      [name, email, hash]
    );
    if (!user) return res.status(400).json({ message: "Exists" });
    sendLogin(res, user);
  } catch (error) {
    logError("Registration failed", error);
    res.status(500).json({ message: "Registration failed" });
  }
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    return res.status(400).json({ message: "Invalid" });
  }

  try {
    const user = await db.one("SELECT * FROM users WHERE email = $1", [email]);
    if (!user) return res.status(400).json({ message: "Invalid" });
    // Existing hashes used cost 10 and may have accepted passwords longer than bcrypt's limit.
    const exceedsLimit = bcrypt.getRounds(user.passwordHash) >= passwordCost && bcrypt.truncates(password);
    if (exceedsLimit || !await bcrypt.compare(password, user.passwordHash)) {
      return res.status(400).json({ message: "Invalid" });
    }
    sendLogin(res, user);
  } catch (error) {
    logError("Login failed", error);
    res.status(500).json({ message: "Login failed" });
  }
});

module.exports = router;
