const express = require("express");
const auth = require("../middleware/auth");
const db = require("../db");
const logError = require("../logError");
const router = express.Router();

const taskFields = `_id, title, subject, to_char(due_date, 'YYYY-MM-DD') AS "dueDate", completed`;

router.use(auth);

function readTask(body) {
  const { title, subject = "", dueDate = null } = body ?? {};
  if (typeof title !== "string" || typeof subject !== "string") return null;
  const cleanTitle = title.trim();
  const cleanSubject = subject.trim();
  if (!cleanTitle || cleanTitle.length > 160 || cleanSubject.length > 60 ||
      cleanTitle.includes("\0") || cleanSubject.includes("\0")) return null;

  if (dueDate !== null) {
    if (typeof dueDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate) ||
        dueDate.startsWith("0000")) return null;
    const date = new Date(dueDate);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== dueDate) return null;
  }

  return [cleanTitle, cleanSubject, dueDate];
}

function sendTask(res, task) {
  if (!task) return res.status(404).json({ message: "Task not found" });
  res.json(task);
}

router.get("/", async (req, res) => {
  const tasks = await db.many(
    `SELECT ${taskFields} FROM study_tasks WHERE owner_id = $1
     ORDER BY completed, due_date NULLS LAST, created_at DESC, _id`,
    [req.user.id]
  );
  res.json(tasks);
});

router.post("/", async (req, res) => {
  const fields = readTask(req.body);
  if (!fields) return res.status(400).json({ message: "Enter a title, valid subject, and optional due date" });

  const task = await db.one(
    `INSERT INTO study_tasks (owner_id, title, subject, due_date)
     VALUES ($1, $2, $3, $4) RETURNING ${taskFields}`,
    [req.user.id, ...fields]
  );
  res.status(201).json(task);
});

router.put("/:id", async (req, res) => {
  const fields = readTask(req.body);
  if (!fields) return res.status(400).json({ message: "Enter a title, valid subject, and optional due date" });

  sendTask(res, await db.one(
    `UPDATE study_tasks SET title = $3, subject = $4, due_date = $5
     WHERE owner_id = $1 AND _id = $2 RETURNING ${taskFields}`,
    [req.user.id, req.params.id, ...fields]
  ));
});

router.patch("/:id", async (req, res) => {
  const { completed } = req.body ?? {};
  if (typeof completed !== "boolean") return res.status(400).json({ message: "Invalid task status" });

  sendTask(res, await db.one(
    `UPDATE study_tasks SET completed = $3
     WHERE owner_id = $1 AND _id = $2 RETURNING ${taskFields}`,
    [req.user.id, req.params.id, completed]
  ));
});

router.delete("/:id", async (req, res) => {
  const task = await db.one(
    "DELETE FROM study_tasks WHERE owner_id = $1 AND _id = $2 RETURNING _id",
    [req.user.id, req.params.id]
  );
  if (!task) return res.status(404).json({ message: "Task not found" });
  res.sendStatus(204);
});

router.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  logError("Study Planner request failed", err);
  res.status(500).json({ message: "Could not access study tasks" });
});

module.exports = router;
