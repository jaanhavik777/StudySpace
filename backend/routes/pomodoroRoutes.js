const logError = require("../logError");
const express = require("express");
const db = require("../db");
const router = express.Router();

router.get("/:user", async (req, res) => {
  try {
    const data = await db.one('SELECT * FROM pomodoro WHERE "user" = $1', [req.params.user]);
    res.json(data || {
      user: req.params.user,
      totalSessions: 0,
      totalStudyTime: 0,
      tasksDone: 0,
      todos: [],
      notes: ""
    });
  } catch (err) {
    logError("Pomodoro load failed", err);
    res.status(500).json({ error: "Error loading Pomodoro data" });
  }
});

router.post("/update", async (req, res) => {
  const { user, totalSessions, totalStudyTime, tasksDone, todos, notes } = req.body;
  if (!user || (todos !== undefined && !Array.isArray(todos))) {
    return res.status(400).json({ error: "Invalid Pomodoro data" });
  }

  try {
    const updated = await db.one(
      `INSERT INTO pomodoro ("user", "totalSessions", "totalStudyTime", "tasksDone", todos, notes)
      VALUES ($1, COALESCE($2::double precision, 0), COALESCE($3::double precision, 0),
        COALESCE($4::double precision, 0), COALESCE($5::jsonb, '[]'), COALESCE($6, ''))
      ON CONFLICT ("user") DO UPDATE SET
        "totalSessions" = COALESCE($2, pomodoro."totalSessions"),
        "totalStudyTime" = COALESCE($3, pomodoro."totalStudyTime"),
        "tasksDone" = COALESCE($4, pomodoro."tasksDone"),
        todos = COALESCE($5, pomodoro.todos),
        notes = COALESCE($6, pomodoro.notes),
        "updatedAt" = now()
      RETURNING *`,
      [user, totalSessions, totalStudyTime, tasksDone, todos && JSON.stringify(todos), notes]
    );
    res.json(updated);
  } catch (err) {
    logError("Pomodoro update failed", err);
    res.status(500).json({ error: "Error saving Pomodoro data" });
  }
});

module.exports = router;
