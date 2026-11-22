const express = require('express');
const db = require('../database/db');

const router = express.Router();
const pad = (n) => String(n).padStart(2, '0');

function parseMonthYear(src) {
  const now = new Date();
  const month = src.month === undefined ? now.getMonth() + 1 : Number(src.month);
  const year = src.year === undefined ? now.getFullYear() : Number(src.year);
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return null;
  return { month, year };
}

// Shared with the dashboard route.
function monthSummary(userId, month, year) {
  const start = `${year}-${pad(month)}-01`;
  const next = month === 12 ? `${year + 1}-01-01` : `${year}-${pad(month + 1)}-01`;
  const budgetRow = db.prepare('SELECT amount FROM budgets WHERE user_id = ? AND month = ? AND year = ?').get(userId, month, year);
  const { spent, count } = db
    .prepare('SELECT COALESCE(SUM(amount), 0) AS spent, COUNT(*) AS count FROM expenses WHERE user_id = ? AND date >= ? AND date < ?')
    .get(userId, start, next);
  const budget = budgetRow ? budgetRow.amount : 0;
  const percent = budget > 0 ? (spent / budget) * 100 : 0;
  let status = 'none';
  if (budget > 0) status = spent > budget ? 'exceeded' : percent >= 80 ? 'warning' : 'ok';
  return {
    month, year, budget,
    spent: Math.round(spent * 100) / 100,
    remaining: Math.round((budget - spent) * 100) / 100,
    percent: Math.round(percent * 10) / 10,
    status, count,
  };
}

router.get('/', (req, res) => {
  const my = parseMonthYear(req.query);
  if (!my) return res.status(400).json({ error: 'Invalid month or year.' });
  res.json({ budget: monthSummary(req.session.userId, my.month, my.year) });
});

router.put('/', (req, res) => {
  const my = parseMonthYear(req.body);
  if (!my) return res.status(400).json({ error: 'Invalid month or year.' });
  const amount = Number(req.body.amount);
  if (req.body.amount === '' || req.body.amount === null || !Number.isFinite(amount) || amount < 0 || amount > 1e9) {
    return res.status(400).json({ error: 'Budget must be 0 or more.' });
  }
  db.prepare(`INSERT INTO budgets (user_id, month, year, amount) VALUES (?, ?, ?, ?)
              ON CONFLICT(user_id, month, year) DO UPDATE SET amount = excluded.amount`)
    .run(req.session.userId, my.month, my.year, Math.round(amount * 100) / 100);
  res.json({ budget: monthSummary(req.session.userId, my.month, my.year) });
});

module.exports = router;
module.exports.monthSummary = monthSummary;
