const express = require('express');
const { getDb, userRef } = require('../database/mongo');
const asyncHandler = require('../middleware/asyncHandler');
const { validDate, amountValue, parseId, apiDoc } = require('../lib/validation');
const router = express.Router();
const CATEGORIES = ['Salary', 'Freelance', 'Business', 'Investments', 'Rental Income', 'Other'];
function validate(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) body = {};
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const amount = amountValue(body.amount, { min: 0.01 });
  const category = body.category;
  const date = body.date;
  const description = body.description == null ? null : typeof body.description === 'string' ? body.description.trim() : undefined;
  if (!title || title.length > 100) return { error: 'Title is required (max 100 characters).' };
  if (amount === null) return { error: 'Amount must be greater than 0 and no more than 1,000,000,000.' };
  if (!CATEGORIES.includes(category)) return { error: 'Choose a valid income category.' };
  if (!validDate(date)) return { error: 'Enter a valid date.' };
  if (description === undefined || (description && description.length > 500)) return { error: 'Description must be 500 characters or fewer.' };
  return { value: { title, amount, category, date, description: description || null } };
}
function rangeFilter({ category, month, year, from, to }) {
  const filter = {};
  if (category && category !== 'All') {
    if (!CATEGORIES.includes(category)) return { error: 'Unknown income category.' };
    filter.category = category;
  }
  if (month !== undefined) {
    const m = Number(month), y = year === undefined ? new Date().getFullYear() : Number(year);
    if (!Number.isInteger(m) || m < 1 || m > 12) return { error: 'Invalid month.' };
    if (!Number.isInteger(y) || y < 2000 || y > 2100) return { error: 'Invalid year.' };
    const start = `${y}-${String(m).padStart(2, '0')}-01`;
    const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
    filter.date = { $gte: start, $lt: next };
  } else if (year !== undefined) {
    const y = Number(year);
    if (!Number.isInteger(y) || y < 2000 || y > 2100) return { error: 'Invalid year.' };
    filter.date = { $gte: `${y}-01-01`, $lt: `${y + 1}-01-01` };
  }
  if (from !== undefined || to !== undefined) {
    if ((from !== undefined && !validDate(from)) || (to !== undefined && !validDate(to))) return { error: 'Enter a valid date range.' };
    if (from && to && from > to) return { error: 'Start date must not be after end date.' };
    filter.date = { ...(filter.date || {}), ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
  }
  return { filter };
}
router.get('/', asyncHandler(async (req, res) => {
  const { filter, error } = rangeFilter(req.query);
  if (error) return res.status(400).json({ error });
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  if (search.length > 100) return res.status(400).json({ error: 'Search text must be 100 characters or fewer.' });
  const match = { userId: userRef(req.session.userId), ...filter };
  if (search) match.title = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  const collection = getDb().collection('incomes');
  if (req.query.page === undefined && req.query.pageSize === undefined) {
    const incomes = await collection.find(match).sort({ date: -1, _id: -1 }).toArray();
    return res.json({ incomes: incomes.map(apiDoc) });
  }
  const page = Number(req.query.page ?? 1), pageSize = Number(req.query.pageSize ?? 25);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    return res.status(400).json({ error: 'Invalid page or page size.' });
  }
  const [incomes, total, totals] = await Promise.all([
    collection.find(match).sort({ date: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
    collection.countDocuments(match),
    collection.aggregate([{ $match: match }, { $group: { _id: null, amount: { $sum: '$amount' } } }]).toArray(),
  ]);
  res.json({ incomes: incomes.map(apiDoc), page, pageSize, total, totalAmount: Math.round((totals[0]?.amount || 0) * 100) / 100 });
}));
router.post('/', asyncHandler(async (req, res) => {
  const { value, error } = validate(req.body);
  if (error) return res.status(400).json({ error });
  const doc = { ...value, userId: userRef(req.session.userId), createdAt: new Date(), updatedAt: new Date() };
  const result = await getDb().collection('incomes').insertOne(doc);
  res.status(201).json({ income: apiDoc({ ...doc, _id: result.insertedId }) });
}));
router.put('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, require('../database/mongo'));
  if (!id) return res.status(400).json({ error: 'Invalid income id.' });
  const { value, error } = validate(req.body);
  if (error) return res.status(400).json({ error });
  const updated = await getDb().collection('incomes').findOneAndUpdate({ _id: id, userId: userRef(req.session.userId) }, { $set: { ...value, updatedAt: new Date() } }, { returnDocument: 'after' });
  if (!updated) return res.status(404).json({ error: 'Income record not found.' });
  res.json({ income: apiDoc(updated) });
}));
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, require('../database/mongo'));
  if (!id) return res.status(400).json({ error: 'Invalid income id.' });
  const result = await getDb().collection('incomes').deleteOne({ _id: id, userId: userRef(req.session.userId) });
  if (!result.deletedCount) return res.status(404).json({ error: 'Income record not found.' });
  res.json({ ok: true });
}));
module.exports = router;
module.exports.CATEGORIES = CATEGORIES;
module.exports.validate = validate;
module.exports.rangeFilter = rangeFilter;
