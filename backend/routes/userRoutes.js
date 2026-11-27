const express = require("express");
const router = express.Router();
const db = require("../db");
const auth = require("../middleware/auth");

router.get("/", auth, async (req, res) => {
  try {
    const users = await db.many('SELECT _id, name, email FROM users');
    res.json(users);
  } catch (e) {
    res.status(500).json({ message: "err" });
  }
});

module.exports = router;
