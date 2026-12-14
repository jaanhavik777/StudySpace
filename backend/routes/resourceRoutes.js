const logError = require("../logError");
const express = require('express');
const auth = require('../middleware/auth');
const db = require('../db');
const webUrl = require('../webUrl');
const router = express.Router();

// creates new resource (auth required)
router.post('/', auth, async (req, res) => {
  try {
    const { title, description, link, subject, uploadedBy } = req.body;
    if (!title) return res.status(400).json({ message: 'Missing title' });
    const safeLink = link === undefined || link === null || link === '' ? '' : webUrl(link);
    if (safeLink === null) return res.status(400).json({ message: 'Link must be an HTTP or HTTPS URL' });

    const r = await db.one(
      'INSERT INTO resources (title, description, link, subject, "uploadedBy") VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [title, description || '', safeLink, subject || '', uploadedBy || req.user.email]
    );
    return res.json(r);
  } catch (e) {
    logError("RESOURCE CREATE ERROR", e);
    return res.status(500).json({ message: 'Create failed' });
  }
});

// gets all resources (doesnt req authentication)
router.get('/', async (req, res) => {
  try {
    const list = await db.many('SELECT * FROM resources ORDER BY "createdAt" DESC');
    return res.json(list);
  } catch (e) {
    logError("RESOURCE LIST ERROR", e);
    return res.status(500).json([]);
  }
});

// delete resource (auth required)
router.delete('/:id', auth, async (req, res) => {
  try {
    const deleted = await db.one('DELETE FROM resources WHERE _id = $1 RETURNING _id', [req.params.id]);
    if (!deleted) return res.status(404).json({ message: 'Resource not found' });
    return res.json({ message: 'Deleted' });
  } catch (e) {
    logError("RESOURCE DELETE ERROR", e);
    return res.status(500).json({ message: 'Delete failed' });
  }
});

module.exports = router;
