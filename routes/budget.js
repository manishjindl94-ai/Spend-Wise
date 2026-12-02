const express = require('express');
const { getDb, userRef, objectId } = require('../database/mongo');
const asyncHandler = require('../middleware/asyncHandler');
const { amountValue } = require('../lib/validation');
const router = express.Router();
const pad = (n) => String(n).padStart(2, '0');
function parseMonthYear(source = {}) {
  const now = new Date();
  const month = source.month === undefined ? now.getMonth() + 1 : Number(source.month);
  const year = source.year === undefined ? now.getFullYear() : Number(source.year);
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2000 || year > 2100) return null;
  return { month, year };
}
function periodBounds(month, year) {
  const start = `${year}-${pad(month)}-01`;
  const next = month === 12 ? `${year + 1}-01-01` : `${year}-${pad(month + 1)}-01`;
  return { start, next };
}
async function monthSummary(userId, month, year) {
  const db = getDb();
  const { start, next } = periodBounds(month, year);
  const [budgetRow, aggregates] = await Promise.all([
    db.collection('budgets').findOne({ userId: objectId(userId), month, year }),
    db.collection('expenses').aggregate([
      { $match: { userId: objectId(userId), date: { $gte: start, $lt: next } } },
      { $group: { _id: null, spent: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]).toArray(),
  ]);
  const spent = Math.round((Number(aggregates[0]?.spent) || 0) * 100) / 100;
  const budget = Number(budgetRow?.amount) || 0;
  const percent = budget > 0 ? Math.round((spent / budget) * 1000) / 10 : 0;
  let status = 'none';
  if (budget > 0) status = spent > budget ? 'exceeded' : percent >= 80 ? 'warning' : 'ok';
  return { month, year, budget, spent, remaining: Math.round((budget - spent) * 100) / 100, percent, status, count: Number(aggregates[0]?.count) || 0 };
}
router.get('/', asyncHandler(async (req, res) => {
  const period = parseMonthYear(req.query);
  if (!period) return res.status(400).json({ error: 'Invalid month or year.' });
  res.json({ budget: await monthSummary(req.session.userId, period.month, period.year) });
}));
router.put('/', asyncHandler(async (req, res) => {
  const period = parseMonthYear(req.body);
  if (!period) return res.status(400).json({ error: 'Invalid month or year.' });
  const amount = amountValue(req.body?.amount, { min: 0 });
  if (amount === null) return res.status(400).json({ error: 'Budget must be 0 or more and no more than 1,000,000,000.' });
  const userId = userRef(req.session.userId);
  await getDb().collection('budgets').updateOne({ userId, ...period }, { $set: { amount, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } }, { upsert: true });
  res.json({ budget: await monthSummary(req.session.userId, period.month, period.year) });
}));
module.exports = router;
module.exports.monthSummary = monthSummary;
module.exports.parseMonthYear = parseMonthYear;
module.exports.periodBounds = periodBounds;
