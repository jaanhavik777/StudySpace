const logError = require("../logError");
const express = require("express");
const auth = require("../middleware/auth");
const db = require("../db");
const webUrl = require("../webUrl");
const router = express.Router();

const messageWithSender = `
  SELECT m.*, json_build_object('_id', u._id, 'name', u.name, 'email', u.email) AS "from"
  FROM messages m JOIN users u ON u._id = m."from"
`;

function dmRoom(me, other) {
  return `dm:${[me, other].sort().join(":")}`;
}

function messageRoutes(type, path, getRoom) {
  router.get(path, auth, async (req, res) => {
    try {
      const messages = await db.many(
        `${messageWithSender} WHERE m.room = $1 AND m.type = $2 ORDER BY m."createdAt", m._id`,
        [getRoom(req), type]
      );
      res.json(messages);
    } catch (err) {
      logError("Message history failed", err);
      res.status(500).json({ message: "Could not load messages" });
    }
  });

  router.post(path, auth, async (req, res) => {
    const { text = "", attachments = [] } = req.body;
    if (typeof text !== "string" || !Array.isArray(attachments)) {
      return res.status(400).json({ message: "Invalid message" });
    }
    if (!text.trim() && attachments.length === 0) {
      return res.status(400).json({ message: "Empty message" });
    }

    const safeAttachments = [];
    for (const attachment of attachments) {
      const url = webUrl(attachment?.url);
      if (!url || typeof attachment.name !== "string" || typeof attachment.mime !== "string") {
        return res.status(400).json({ message: "Invalid attachment" });
      }
      safeAttachments.push({ url, name: attachment.name, mime: attachment.mime });
    }

    const room = getRoom(req);
    try {
      const message = await db.one(
        `WITH inserted AS (
          INSERT INTO messages (type, room, "from", "toUser", session, text, attachments)
          VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *
        )
        SELECT m.*, json_build_object('_id', u._id, 'name', u.name, 'email', u.email) AS "from"
        FROM inserted m JOIN users u ON u._id = m."from"`,
        [type, room, req.user.id, req.params.otherId, req.params.sessionId, text, JSON.stringify(safeAttachments)]
      );
      req.app.get("io")?.to(room).emit("message", message);
      res.json(message);
    } catch (err) {
      if (err.code === "23503") return res.status(404).json({ message: "User or session not found" });
      logError("Message creation failed", err);
      res.status(500).json({ message: "Could not send message" });
    }
  });
}

messageRoutes("dm", "/dm/:otherId", (req) => dmRoom(req.user.id, req.params.otherId));
messageRoutes("session", "/session/:sessionId", (req) => `session:${req.params.sessionId}`);

async function sendUpdate(req, res, update, values, event) {
  const message = await db.one(
    `WITH updated AS (${update} RETURNING *)
     SELECT m.*, json_build_object('_id', u._id, 'name', u.name, 'email', u.email) AS "from"
     FROM updated m JOIN users u ON u._id = m."from"`,
    values
  );
  if (!message) {
    const exists = await db.one("SELECT _id FROM messages WHERE _id = $1", [req.params.msgId]);
    return exists
      ? res.status(403).json({ message: "Forbidden" })
      : res.status(404).json({ message: "Not found" });
  }
  req.app.get("io")?.to(message.room).emit(event, message);
  res.json(message);
}

router.put("/edit/:msgId", auth, async (req, res) => {
  const { text } = req.body;
  if (typeof text !== "string") return res.status(400).json({ message: "Invalid text" });
  try {
    await sendUpdate(req, res,
      'UPDATE messages SET text = $3, edited = true WHERE _id = $1 AND "from" = $2',
      [req.params.msgId, req.user.id, text], "messageEdited"
    );
  } catch (err) {
    logError("Message edit failed", err);
    res.status(500).json({ message: "Could not edit message" });
  }
});

router.post("/react/:msgId", auth, async (req, res) => {
  const { emoji } = req.body;
  if (typeof emoji !== "string" || !emoji.trim()) {
    return res.status(400).json({ message: "Invalid reaction" });
  }
  const reaction = JSON.stringify({ user: req.user.id, emoji });
  try {
    await sendUpdate(req, res,
      `UPDATE messages SET reactions = CASE
        WHEN reactions @> jsonb_build_array($3::jsonb) THEN COALESCE(
          (SELECT jsonb_agg(value ORDER BY position)
           FROM jsonb_array_elements(reactions) WITH ORDINALITY AS r(value, position)
           WHERE value <> $3::jsonb), '[]'::jsonb
        )
        ELSE reactions || jsonb_build_array($3::jsonb)
      END
      WHERE _id = $1 AND (type = 'session' OR "from" = $2 OR "toUser" = $2)`,
      [req.params.msgId, req.user.id, reaction], "messageReacted"
    );
  } catch (err) {
    logError("Message reaction failed", err);
    res.status(500).json({ message: "Could not save reaction" });
  }
});

module.exports = router;
