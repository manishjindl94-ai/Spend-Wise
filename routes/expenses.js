const express = require('express');
const { getDb, userRef } = require('../database/mongo');
const asyncHandler = require('../middleware/asyncHandler');
const { validDate, amountValue, parseId, apiDoc } = require('../lib/validation');
const router = express.Router();
const CATEGORIES = ['Food', 'Transportation', 'Shopping', 'Education', 'Entertainment', 'Healthcare', 'Other'];
// Both transaction collections contribute to the year picker.
router.get('/transaction-years', asyncHandler(async (req, res) => {
  const userId = userRef(req.session.userId);
  const years = await Promise.all(['expenses', 'incomes'].map((name) => getDb().collection(name).aggregate([
    { $match: { userId, date: { $type: 'string', $regex: /^\d{4}-\d{2}-\d{2}/ } } },
    { $group: { _id: { $substrBytes: ['$date', 0, 4] } } },
  ]).toArray()));
  res.json({ years: [...new Set(years.flat().map((row) => row._id))].sort().reverse() });
}));
function validate(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) body = {};
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const amount = amountValue(body.amount, { min: 0.01 });
  const category = body.category;
  const date = body.date;
  const description = body.description == null ? null : typeof body.description === 'string' ? body.description.trim() : undefined;
  if (!title || title.length > 100) return { error: 'Title is required (max 100 characters).' };
  if (amount === null) return { error: 'Amount must be greater than 0 and no more than 1,000,000,000.' };
  if (!CATEGORIES.includes(category)) return { error: 'Choose a valid category.' };
  if (!validDate(date)) return { error: 'Enter a valid date.' };
  if (description === undefined || (description && description.length > 500)) return { error: 'Description must be 500 characters or fewer.' };
  return { value: { title, amount, category, date, description: description || null } };
}
router.get('/', asyncHandler(async (req, res) => {
  const category = req.query.category;
  if (category && category !== 'All' && !CATEGORIES.includes(category)) return res.status(400).json({ error: 'Unknown category.' });
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  if (search.length > 100) return res.status(400).json({ error: 'Search text must be 100 characters or fewer.' });
  const { from, to } = req.query;
  if ((from !== undefined && !validDate(from)) || (to !== undefined && !validDate(to)) || (from && to && from > to)) {
    return res.status(400).json({ error: 'Enter a valid date range.' });
  }
  const page = Number(req.query.page ?? 1), pageSize = Number(req.query.pageSize ?? 25);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) return res.status(400).json({ error: 'Invalid page or page size.' });
  const filter = { userId: userRef(req.session.userId), ...(category && category !== 'All' ? { category } : {}), ...(search ? { title: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } } : {}) };
  if (from || to) filter.date = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
  const db = getDb().collection('expenses');
  const [expenses, total, totalRows] = await Promise.all([
    db.find(filter).sort({ date: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
    db.countDocuments(filter),
    db.aggregate([{ $match: filter }, { $group: { _id: null, amount: { $sum: '$amount' } } }]).toArray(),
  ]);
  res.json({ expenses: expenses.map(apiDoc), page, pageSize, total, totalSpent: Math.round((totalRows[0]?.amount || 0) * 100) / 100 });
}));
router.post('/', asyncHandler(async (req, res) => {
  const { value, error } = validate(req.body);
  if (error) return res.status(400).json({ error });
  const doc = { ...value, userId: userRef(req.session.userId), createdAt: new Date(), updatedAt: new Date() };
  const result = await getDb().collection('expenses').insertOne(doc);
  res.status(201).json({ expense: apiDoc({ ...doc, _id: result.insertedId }) });
}));
router.put('/:id', asyncHandler(async (req, res) => {
  const _id = parseId(req.params.id, require('../database/mongo'));
  if (!_id) return res.status(400).json({ error: 'Invalid expense id.' });
  const { value, error } = validate(req.body);
  if (error) return res.status(400).json({ error });
  const userId = userRef(req.session.userId);
  const result = await getDb().collection('expenses').findOneAndUpdate({ _id, userId }, { $set: { ...value, updatedAt: new Date() } }, { returnDocument: 'after' });
  if (!result) return res.status(404).json({ error: 'Expense not found.' });
  res.json({ expense: apiDoc(result) });
}));
router.delete('/:id', asyncHandler(async (req, res) => {
  const _id = parseId(req.params.id, require('../database/mongo'));
  if (!_id) return res.status(400).json({ error: 'Invalid expense id.' });
  const result = await getDb().collection('expenses').deleteOne({ _id, userId: userRef(req.session.userId) });
  if (!result.deletedCount) return res.status(404).json({ error: 'Expense not found.' });
  res.json({ ok: true });
}));
module.exports = router;
module.exports.validate = validate;
module.exports.CATEGORIES = CATEGORIES;
