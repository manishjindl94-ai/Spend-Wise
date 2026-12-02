const express = require('express');
const { getDb, userRef, objectId } = require('../database/mongo');
const asyncHandler = require('../middleware/asyncHandler');
const { amountValue, parseId } = require('../lib/validation');
const router = express.Router();
const CATEGORIES = ['Food', 'Transportation', 'Shopping', 'Education', 'Entertainment', 'Healthcare', 'Other'];
const round = (n) => Math.round(n * 100) / 100;
function period(month, year) {
  const m = Number(month), y = Number(year);
  return Number.isInteger(m) && m >= 1 && m <= 12 && Number.isInteger(y) && y >= 2000 && y <= 2100 ? { month: m, year: y } : null;
}
function validBody(body = {}, defaults = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) body = {};
  const category = body.category ?? defaults.category;
  const chosenPeriod = period(body.month ?? defaults.month, body.year ?? defaults.year);
  const amount = amountValue(body.amount, { min: 0.01 });
  if (!CATEGORIES.includes(category)) return { error: 'Choose a valid expense category.' };
  if (!chosenPeriod) return { error: 'Choose a valid month and year.' };
  if (amount === null) return { error: 'Budget amount must be greater than 0 and no more than 1,000,000,000.' };
  return { value: { category, ...chosenPeriod, amount } };
}
function bounds(month, year) {
  return { start: `${year}-${String(month).padStart(2, '0')}-01`, next: month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01` };
}
async function listFor(userId, month, year) {
  const uid = objectId(userId);
  const { start, next } = bounds(month, year);
  const db = getDb();
  const [limits, totals] = await Promise.all([
    db.collection('categoryBudgets').find({ userId: uid, month, year }).sort({ category: 1 }).toArray(),
    db.collection('expenses').aggregate([
      { $match: { userId: uid, date: { $gte: start, $lt: next } } },
      { $group: { _id: '$category', spent: { $sum: '$amount' } } },
    ]).toArray(),
  ]);
  const spentByCategory = new Map(totals.map((row) => [row._id, Number(row.spent) || 0]));
  return limits.map((row) => {
    const amount = Number.isFinite(Number(row.amount)) ? round(Number(row.amount)) : 0;
    const spent = round(spentByCategory.get(row.category) || 0);
    const remaining = round(amount - spent);
    const percent = amount > 0 ? round(spent / amount * 1000) / 10 : 0;
    return { id: String(row._id), category: row.category, month, year, amount, spent, remaining, percent, status: spent > amount ? 'exceeded' : percent >= 80 ? 'warning' : 'ok' };
  });
}
async function readItem(id, userId) {
  const row = await getDb().collection('categoryBudgets').findOne({ _id: id, userId: objectId(userId) });
  if (!row) return null;
  return (await listFor(userId, row.month, row.year)).find((item) => item.id === String(id)) || null;
}
router.get('/', asyncHandler(async (req, res) => {
  const now = new Date();
  const selected = period(req.query.month ?? now.getMonth() + 1, req.query.year ?? now.getFullYear());
  if (!selected) return res.status(400).json({ error: 'Invalid month or year.' });
  res.json({ ...selected, budgets: await listFor(req.session.userId, selected.month, selected.year) });
}));
router.post('/', asyncHandler(async (req, res) => {
  const { value, error } = validBody(req.body);
  if (error) return res.status(400).json({ error });
  const userId = userRef(req.session.userId);
  await getDb().collection('categoryBudgets').updateOne({ userId, category: value.category, month: value.month, year: value.year }, {
    $set: { amount: value.amount, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() },
  }, { upsert: true });
  const row = await getDb().collection('categoryBudgets').findOne({ userId, category: value.category, month: value.month, year: value.year });
  res.status(201).json({ budget: await readItem(row._id, req.session.userId) });
}));
router.put('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, require('../database/mongo'));
  if (!id) return res.status(400).json({ error: 'Invalid category budget id.' });
  const userId = userRef(req.session.userId);
  const existing = await getDb().collection('categoryBudgets').findOne({ _id: id, userId });
  if (!existing) return res.status(404).json({ error: 'Category budget not found.' });
  const { value, error } = validBody(req.body, existing);
  if (error) return res.status(400).json({ error });
  try {
    await getDb().collection('categoryBudgets').updateOne({ _id: id, userId }, { $set: { ...value, updatedAt: new Date() } });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'A budget already exists for this category and period.' });
    throw err;
  }
  res.json({ budget: await readItem(id, req.session.userId) });
}));
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, require('../database/mongo'));
  if (!id) return res.status(400).json({ error: 'Invalid category budget id.' });
  const result = await getDb().collection('categoryBudgets').deleteOne({ _id: id, userId: userRef(req.session.userId) });
  if (!result.deletedCount) return res.status(404).json({ error: 'Category budget not found.' });
  res.json({ ok: true });
}));
module.exports = router;
module.exports.listFor = listFor;
module.exports.validBody = validBody;
