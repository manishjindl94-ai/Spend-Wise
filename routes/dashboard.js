const express = require('express');
const db = require('../database/db');
const { monthSummary } = require('./budget');

const router = express.Router();
const pad = (n) => String(n).padStart(2, '0');

router.get('/', (req, res) => {
  const userId = req.session.userId;
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const summary = monthSummary(userId, month, year);

  const start = `${year}-${pad(month)}-01`;
  const next = month === 12 ? `${year + 1}-01-01` : `${year}-${pad(month + 1)}-01`;

  const byCategory = db
    .prepare(`SELECT category, ROUND(SUM(amount), 2) AS total FROM expenses
              WHERE user_id = ? AND date >= ? AND date < ?
              GROUP BY category ORDER BY total DESC`)
    .all(userId, start, next);

  const recent = db
    .prepare(`SELECT id, title, amount, category, date FROM expenses
              WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT 6`)
    .all(userId);

  // Last 6 months, oldest first (months with no spending are filled with 0).
  const first = new Date(year, month - 6, 1);
  const firstStr = `${first.getFullYear()}-${pad(first.getMonth() + 1)}-01`;
  const totals = new Map(
    db.prepare(`SELECT substr(date, 1, 7) AS ym, SUM(amount) AS total FROM expenses
                WHERE user_id = ? AND date >= ? GROUP BY ym`)
      .all(userId, firstStr)
      .map((r) => [r.ym, r.total])
  );
  const trend = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(year, month - 1 - i, 1);
    const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    trend.push({ year: d.getFullYear(), month: d.getMonth() + 1, total: Math.round((totals.get(key) || 0) * 100) / 100 });
  }

  res.json({ summary, byCategory, recent, trend });
});

module.exports = router;
