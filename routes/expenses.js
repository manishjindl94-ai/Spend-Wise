const express = require('express');
const db = require('../database/db');

const router = express.Router();
const CATEGORIES = ['Food', 'Transportation', 'Shopping', 'Education', 'Entertainment', 'Healthcare', 'Other'];

function validate(body) {
  const title = String(body.title || '').trim();
  const amount = Number(body.amount);
  const category = String(body.category || '');
  const date = String(body.date || '');
  const description = String(body.description || '').trim();

  if (!title || title.length > 100) return { error: 'Title is required (max 100 characters).' };
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e9) return { error: 'Amount must be greater than 0.' };
  if (!CATEGORIES.includes(category)) return { error: 'Choose a valid category.' };
  const parsed = new Date(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    return { error: 'Enter a valid date.' };
  }
  if (description.length > 500) return { error: 'Description is too long (max 500 characters).' };
  return { value: { title, amount: Math.round(amount * 100) / 100, category, date, description: description || null } };
}

const parseId = (req) => {
  const id = Number(req.params.id);
  return Number.isInteger(id) && id > 0 ? id : null;
};

router.get('/', (req, res) => {
  const { category } = req.query;
  if (category && category !== 'All' && !CATEGORIES.includes(category)) {
    return res.status(400).json({ error: 'Unknown category.' });
  }
  const filtering = category && category !== 'All';
  const rows = db
    .prepare(`SELECT id, title, amount, category, date, description FROM expenses
              WHERE user_id = ? ${filtering ? 'AND category = ?' : ''}
              ORDER BY date DESC, id DESC`)
    .all(...(filtering ? [req.session.userId, category] : [req.session.userId]));
  res.json({ expenses: rows });
});

router.post('/', (req, res) => {
  const { value, error } = validate(req.body);
  if (error) return res.status(400).json({ error });
  const info = db
    .prepare('INSERT INTO expenses (user_id, title, amount, category, date, description) VALUES (?, ?, ?, ?, ?, ?)')
    .run(req.session.userId, value.title, value.amount, value.category, value.date, value.description);
  res.status(201).json({ expense: { id: Number(info.lastInsertRowid), ...value } });
});

router.put('/:id', (req, res) => {
  const id = parseId(req);
  if (!id) return res.status(400).json({ error: 'Invalid expense id.' });
  const { value, error } = validate(req.body);
  if (error) return res.status(400).json({ error });
  const info = db
    .prepare(`UPDATE expenses SET title = ?, amount = ?, category = ?, date = ?, description = ?
              WHERE id = ? AND user_id = ?`)
    .run(value.title, value.amount, value.category, value.date, value.description, id, req.session.userId);
  if (info.changes === 0) return res.status(404).json({ error: 'Expense not found.' });
  res.json({ expense: { id, ...value } });
});

router.delete('/:id', (req, res) => {
  const id = parseId(req);
  if (!id) return res.status(400).json({ error: 'Invalid expense id.' });
  const info = db.prepare('DELETE FROM expenses WHERE id = ? AND user_id = ?').run(id, req.session.userId);
  if (info.changes === 0) return res.status(404).json({ error: 'Expense not found.' });
  res.json({ ok: true });
});

module.exports = router;
