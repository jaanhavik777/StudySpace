const express = require('express');
const auth = require('../middleware/auth');
const db = require('../db');
const webUrl = require('../webUrl');
const router = express.Router();

router.post('/', auth, async (req,res)=>{
  try{
    const {title, description, link} = req.body;
    if(!title) return res.status(400).json({message:'Missing title'});
    const safeLink = link === undefined || link === null || link === '' ? '' : webUrl(link);
    if (safeLink === null) return res.status(400).json({ message: 'Link must be an HTTP or HTTPS URL' });
    const s = await db.one(
      'INSERT INTO study_sessions (title, description, link, "hostEmail") VALUES ($1, $2, $3, $4) RETURNING *',
      [title, description || '', safeLink, req.user.email]
    );
    res.json(s);
  }catch(e){ res.status(500).json({message:'err'}); }
});

router.get('/', async (req,res)=>{
  try{ const list = await db.many('SELECT * FROM study_sessions ORDER BY "createdAt" DESC'); res.json(list); }catch(e){ res.status(500).json({}); }
});

router.get('/:id', async (req,res)=>{
  try{ const s = await db.one('SELECT * FROM study_sessions WHERE _id = $1', [req.params.id]); if(!s) return res.status(404).json({message:'Not found'}); res.json(s); }catch(e){ res.status(500).json({}); }
});

router.put('/:id/notes', auth, async (req,res)=>{
  try{ const session = await db.one(
      'UPDATE study_sessions SET notes = $1, "updatedAt" = now() WHERE _id = $2 RETURNING notes',
      [req.body.notes || '', req.params.id]
    );
    if (!session) return res.status(404).json({ message: 'Not found' });
    res.json({ ok: true, notes: session.notes }); }catch(e){ res.status(500).json({}); }
});

module.exports = router;
