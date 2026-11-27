const express = require("express");
const db = require("../db");
const router = express.Router();

router.get("/", async (req, res) => {
  try {
    res.json(await db.one("SELECT * FROM settings WHERE _id = 'global'"));
  } catch (err) {
    res.status(500).json({ message: "Error loading settings" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { focusTime, shortBreak, longBreak, cyclesBeforeLong } = req.body;
    const settings = await db.one(
      `UPDATE settings SET
        "focusTime" = COALESCE($1, "focusTime"),
        "shortBreak" = COALESCE($2, "shortBreak"),
        "longBreak" = COALESCE($3, "longBreak"),
        "cyclesBeforeLong" = COALESCE($4, "cyclesBeforeLong")
      WHERE _id = 'global' RETURNING *`,
      [focusTime, shortBreak, longBreak, cyclesBeforeLong]
    );
    res.json({ message: "Settings updated successfully", settings });
  } catch (err) {
    res.status(500).json({ message: "Error saving settings" });
  }
});

module.exports = router;
