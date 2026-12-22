const express = require('express');
const { getDb, getClient, userRef } = require('../database/mongo');
const asyncHandler = require('../middleware/asyncHandler');
const { validDate, amountValue, parseId } = require('../lib/validation');
const { calculateBalance } = require('../lib/goalBalances');
const router = express.Router();
const round = (n) => Math.round(Number(n) * 100) / 100;
function optionalText(value, maxLength) {
  if (value === undefined || value === null) return { value: null };
  if (typeof value !== 'string') return { error: 'Description must be text.' };
  const text = value.trim();
  if (text.length > maxLength) return { error: `Description must be ${maxLength} characters or fewer.` };
  return { value: text || null };
}
function optionalDate(value) {
  if (value === undefined || value === null || value === '') return { value: null };
  return validDate(value) ? { value } : { error: 'Enter a valid date.' };
}
function validateGoal(body = {}, { allowSaved = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) body = {};
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (!title || title.length > 100) return { error: 'Title is required (max 100 characters).' };
  const target = amountValue(body.target_amount, { min: 0.01 });
  if (target === null) return { error: 'Target amount must be greater than 0 and no more than 1,000,000,000.' };
  const deadline = optionalDate(body.deadline);
  if (deadline.error) return deadline;
  const description = optionalText(body.description, 500);
  if (description.error) return description;
  const saved = allowSaved ? amountValue(body.saved_amount ?? 0, { min: 0 }) : 0;
  if (saved === null || saved > target) return { error: 'Saved amount must be 0 or more and cannot exceed the target.' };
  return { value: { title, target_amount: target, openingBalance: saved, deadline: deadline.value, description: description.value } };
}
function apiGoal(goal, totals = { contributed: 0, withdrawn: 0 }) {
  const opening = Number(goal.openingBalance) || 0;
  const contributed = Number(totals.contributed) || 0;
  const withdrawn = Number(totals.withdrawn) || 0;
  const saved = calculateBalance(opening, { contributed, withdrawn });
  return {
    id: String(goal._id), title: goal.title, target_amount: Number(goal.targetAmount), saved_amount: saved,
    opening_balance: opening, total_contributed: round(contributed), total_withdrawn: round(withdrawn),
    deadline: goal.deadline || null, description: goal.description || null,
    created_at: goal.createdAt instanceof Date ? goal.createdAt.toISOString() : goal.createdAt,
    updated_at: goal.updatedAt instanceof Date ? goal.updatedAt.toISOString() : goal.updatedAt,
    completed_at: goal.completedAt instanceof Date ? goal.completedAt.toISOString() : goal.completedAt || null,
  };
}
async function contributionTotals(db, userId, goalId, session) {
  const rows = await db.collection('savingsContributions').aggregate([
    { $match: { userId, goalId } },
    { $group: { _id: '$type', total: { $sum: '$amount' } } },
  ], { session }).toArray();
  return { contributed: rows.find((row) => row._id === 'contribution')?.total || 0, withdrawn: rows.find((row) => row._id === 'withdrawal')?.total || 0 };
}
async function balanceOf(db, userId, goal, session) {
  const totals = await contributionTotals(db, userId, goal._id, session);
  return { saved: calculateBalance(goal.openingBalance, totals), totals };
}
async function updateGoalBalance(db, goal, userId, nextBalance, changes, session) {
  const result = await db.collection('savingsGoals').updateOne(
    { _id: goal._id, userId },
    { $set: { savedAmount: nextBalance, updatedAt: new Date(), ...changes }, $inc: { ledgerVersion: 1 } },
    { session },
  );
  if (result.matchedCount !== 1) throw new Error('Savings goal changed while updating its ledger.');
}
async function ownedGoal(id, userId) {
  return getDb().collection('savingsGoals').findOne({ _id: id, userId });
}
function validateContribution(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) body = {};
  if (!['contribution', 'withdrawal'].includes(body.type)) return { error: 'Type must be contribution or withdrawal.' };
  const amount = amountValue(body.amount, { min: 0.01 });
  if (amount === null) return { error: 'Amount must be greater than 0 and no more than 1,000,000,000.' };
  if (!validDate(body.date)) return { error: 'Enter a valid date.' };
  const description = optionalText(body.description, 500);
  if (description.error) return description;
  return { value: { type: body.type, amount, date: body.date, description: description.value } };
}
function utcMonthKey(value) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 7);
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}
function eventTime(value) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return Date.parse(`${value}T00:00:00.000Z`);
  return value instanceof Date ? value.getTime() : Date.parse(value);
}
function eventDateKey(value) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

router.get('/summary', asyncHandler(async (req, res) => {
  const db = getDb(), userId = userRef(req.session.userId);
  const [goals, ledger] = await Promise.all([
    db.collection('savingsGoals').find({ userId }).sort({ createdAt: 1, _id: 1 }).toArray(),
    db.collection('savingsContributions').find({ userId }).sort({ date: 1, createdAt: 1, _id: 1 }).toArray(),
  ]);
  const entriesByGoal = new Map();
  for (const row of ledger) {
    if (!entriesByGoal.has(String(row.goalId))) entriesByGoal.set(String(row.goalId), []);
    entriesByGoal.get(String(row.goalId)).push(row);
  }
  let totalSavings = 0, totalContributed = 0, totalWithdrawn = 0;
  const completionHistory = [], events = [];
  for (const goal of goals) {
    const entries = entriesByGoal.get(String(goal._id)) || [];
    let balance = Number(goal.openingBalance) || 0;
    totalContributed += entries.filter((item) => item.type === 'contribution').reduce((sum, item) => sum + item.amount, 0);
    totalWithdrawn += entries.filter((item) => item.type === 'withdrawal').reduce((sum, item) => sum + item.amount, 0);
    if (balance > 0) events.push({ date: goal.openingBalanceAt || goal.createdAt, amount: balance, opening: balance, contributed: 0, withdrawn: 0 });
    if (balance >= goal.targetAmount && balance > 0) completionHistory.push({ goal_id: String(goal._id), title: goal.title, date: goal.openingBalanceAt || goal.createdAt });
    for (const entry of entries) {
      const before = balance;
      const isContribution = entry.type === 'contribution';
      const delta = isContribution ? entry.amount : -entry.amount;
      balance += delta;
      events.push({ date: entry.date, amount: delta, opening: 0, contributed: isContribution ? entry.amount : 0, withdrawn: isContribution ? 0 : entry.amount });
      if (before < goal.targetAmount && balance >= goal.targetAmount) completionHistory.push({ goal_id: String(goal._id), title: goal.title, date: entry.date });
    }
    totalSavings += balance;
  }
  const monthly = new Map();
  const byDate = new Map();
  let running = 0;
  for (const event of events.sort((a, b) => eventTime(a.date) - eventTime(b.date))) {
    const monthKey = utcMonthKey(event.date);
    const dateKey = eventDateKey(event.date);
    if (!monthKey || !dateKey) continue;
    running += event.amount;
    monthly.set(monthKey, round(running));
    const existing = byDate.get(dateKey) || { date: dateKey, total: 0, contributed: 0, withdrawn: 0, opening: 0, net_change: 0 };
    existing.total = round(running);
    existing.contributed = round(existing.contributed + event.contributed);
    existing.withdrawn = round(existing.withdrawn + event.withdrawn);
    existing.opening = round(existing.opening + event.opening);
    existing.net_change = round(existing.net_change + event.amount);
    byDate.set(dateKey, existing);
  }
  res.json({
    total_savings: round(totalSavings), total_contributed: round(totalContributed), total_withdrawn: round(totalWithdrawn),
    completed_goals: goals.filter((goal) => round((Number(goal.openingBalance) || 0) + (entriesByGoal.get(String(goal._id)) || []).reduce((sum, item) => sum + (item.type === 'contribution' ? item.amount : -item.amount), 0)) >= goal.targetAmount).length,
    active_goals: goals.filter((goal) => round((Number(goal.openingBalance) || 0) + (entriesByGoal.get(String(goal._id)) || []).reduce((sum, item) => sum + (item.type === 'contribution' ? item.amount : -item.amount), 0)) < goal.targetAmount).length,
    completion_history: completionHistory.map((item) => ({ ...item, date: item.date instanceof Date ? item.date.toISOString().slice(0, 10) : String(item.date).slice(0, 10) })),
    progress_over_time: [...monthly].map(([month, total]) => ({ month, total })),
    progress_timeline: [...byDate.values()],
  });
}));
router.get('/', asyncHandler(async (req, res) => {
  const db = getDb(), userId = userRef(req.session.userId);
  const goals = await db.collection('savingsGoals').find({ userId }).sort({ createdAt: -1, _id: -1 }).toArray();
  const serialized = await Promise.all(goals.map(async (goal) => apiGoal(goal, await contributionTotals(db, userId, goal._id))));
  res.json({ goals: serialized });
}));
router.post('/', asyncHandler(async (req, res) => {
  const { value, error } = validateGoal(req.body, { allowSaved: true });
  if (error) return res.status(400).json({ error });
  const date = new Date();
  const goal = { userId: userRef(req.session.userId), title: value.title, targetAmount: value.target_amount, openingBalance: value.openingBalance, openingBalanceAt: date, deadline: value.deadline, description: value.description, createdAt: date, updatedAt: date, completedAt: value.openingBalance >= value.target_amount ? date : null };
  const result = await getDb().collection('savingsGoals').insertOne(goal);
  res.status(201).json({ goal: apiGoal({ ...goal, _id: result.insertedId }) });
}));
router.put('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, require('../database/mongo'));
  if (!id) return res.status(400).json({ error: 'Invalid goal id.' });
  const { value, error } = validateGoal(req.body);
  if (error) return res.status(400).json({ error });
  const db = getDb(), userId = userRef(req.session.userId);
  const current = await ownedGoal(id, userId);
  if (!current) return res.status(404).json({ error: 'Savings goal not found.' });
  const { saved } = await balanceOf(db, userId, current);
  if (value.target_amount < saved) return res.status(400).json({ error: 'Target amount cannot be lower than the current saved amount.' });
  const now = new Date();
  const version = current.ledgerVersion === undefined ? { $exists: false } : current.ledgerVersion;
  const completedAt = saved >= value.target_amount ? current.completedAt || now : null;
  const updated = await db.collection('savingsGoals').findOneAndUpdate(
    { _id: id, userId, ledgerVersion: version },
    { $set: { title: value.title, targetAmount: value.target_amount, deadline: value.deadline, description: value.description, savedAmount: saved, completedAt, updatedAt: now }, $inc: { ledgerVersion: 1 } },
    { returnDocument: 'after' },
  );
  if (!updated) return res.status(409).json({ error: 'Goal balance changed. Refresh and try again.' });
  res.json({ goal: apiGoal(updated, await contributionTotals(db, userId, id)) });
}));
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, require('../database/mongo'));
  if (!id) return res.status(400).json({ error: 'Invalid goal id.' });
  const db = getDb(), userId = userRef(req.session.userId);
  const session = getClient().startSession();
  try {
    let deleted = false;
    await session.withTransaction(async () => {
      const result = await db.collection('savingsGoals').deleteOne({ _id: id, userId }, { session });
      if (!result.deletedCount) return;
      await db.collection('savingsContributions').deleteMany({ goalId: id, userId }, { session });
      deleted = true;
    });
    if (!deleted) return res.status(404).json({ error: 'Savings goal not found.' });
    res.json({ ok: true });
  } finally { await session.endSession(); }
}));
router.get('/:id/contributions', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, require('../database/mongo'));
  if (!id) return res.status(400).json({ error: 'Invalid goal id.' });
  const db = getDb(), userId = userRef(req.session.userId);
  const page = Number(req.query.page ?? 1), pageSize = Number(req.query.pageSize ?? 25);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) return res.status(400).json({ error: 'Invalid page or page size.' });
  const goal = await ownedGoal(id, userId);
  if (!goal) return res.status(404).json({ error: 'Savings goal not found.' });
  const filter = { goalId: id, userId };
  const [rows, totals, total] = await Promise.all([
    db.collection('savingsContributions').find(filter).sort({ date: -1, createdAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).toArray(),
    contributionTotals(db, userId, id),
    db.collection('savingsContributions').countDocuments(filter),
  ]);
  res.json({ goal_id: String(id), opening_balance: Number(goal.openingBalance) || 0, saved_amount: apiGoal(goal, totals).saved_amount, total_contributed: round(totals.contributed), total_withdrawn: round(totals.withdrawn), page, pageSize, total, contributions: rows.map((row) => ({ id: String(row._id), type: row.type, amount: row.amount, date: row.date, description: row.description, created_at: row.createdAt.toISOString(), updated_at: row.updatedAt.toISOString() })) });
}));
router.post('/:id/contributions', asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, require('../database/mongo'));
  if (!id) return res.status(400).json({ error: 'Invalid goal id.' });
  const { value, error } = validateContribution(req.body);
  if (error) return res.status(400).json({ error });
  const db = getDb(), userId = userRef(req.session.userId), session = getClient().startSession();
  let response;
  try {
    await session.withTransaction(async () => {
      const goal = await db.collection('savingsGoals').findOne({ _id: id, userId }, { session });
      if (!goal) { response = { status: 404, body: { error: 'Savings goal not found.' } }; return; }
      const { saved, totals } = await balanceOf(db, userId, goal, session);
      const next = round(saved + (value.type === 'contribution' ? value.amount : -value.amount));
      if (next < 0) { response = { status: 400, body: { error: 'Withdrawal cannot exceed the amount currently saved.' } }; return; }
      if (next > goal.targetAmount) { response = { status: 400, body: { error: 'Contribution cannot make saved amount exceed the target.' } }; return; }
      const now = new Date();
      const doc = { userId, goalId: id, ...value, createdAt: now, updatedAt: now };
      const result = await db.collection('savingsContributions').insertOne(doc, { session });
      const completedAt = next >= goal.targetAmount ? goal.completedAt || new Date(`${value.date}T00:00:00.000Z`) : null;
      await updateGoalBalance(db, goal, userId, next, { completedAt }, session);
      const updatedTotals = { contributed: totals.contributed + (value.type === 'contribution' ? value.amount : 0), withdrawn: totals.withdrawn + (value.type === 'withdrawal' ? value.amount : 0) };
      response = { status: 201, body: { contribution: { id: String(result.insertedId), ...value, created_at: now.toISOString(), updated_at: now.toISOString() }, goal: apiGoal({ ...goal, savedAmount: next, completedAt }, updatedTotals) } };
    });
    res.status(response.status).json(response.body);
  } finally { await session.endSession(); }
}));
router.put('/:id/contributions/:contributionId', asyncHandler(async (req, res) => {
  const goalId = parseId(req.params.id, require('../database/mongo'));
  const contributionId = parseId(req.params.contributionId, require('../database/mongo'));
  if (!goalId || !contributionId) return res.status(400).json({ error: 'Invalid goal or contribution id.' });
  const { value, error } = validateContribution(req.body);
  if (error) return res.status(400).json({ error });
  const db = getDb(), userId = userRef(req.session.userId), session = getClient().startSession();
  let response;
  try {
    await session.withTransaction(async () => {
      const goal = await db.collection('savingsGoals').findOne({ _id: goalId, userId }, { session });
      const old = await db.collection('savingsContributions').findOne({ _id: contributionId, goalId, userId }, { session });
      if (!goal || !old) { response = { status: 404, body: { error: 'Contribution record not found.' } }; return; }
      const { saved, totals } = await balanceOf(db, userId, goal, session);
      const oldDelta = old.type === 'contribution' ? old.amount : -old.amount;
      const newDelta = value.type === 'contribution' ? value.amount : -value.amount;
      const next = round(saved - oldDelta + newDelta);
      if (next < 0) { response = { status: 400, body: { error: 'Withdrawal cannot exceed the amount currently saved.' } }; return; }
      if (next > goal.targetAmount) { response = { status: 400, body: { error: 'Contribution cannot make saved amount exceed the target.' } }; return; }
      const now = new Date();
      await db.collection('savingsContributions').updateOne({ _id: contributionId, goalId, userId }, { $set: { ...value, updatedAt: now } }, { session });
      const completedAt = next >= goal.targetAmount ? goal.completedAt || new Date(`${value.date}T00:00:00.000Z`) : null;
      await updateGoalBalance(db, goal, userId, next, { completedAt }, session);
      const updatedTotals = { contributed: totals.contributed - (old.type === 'contribution' ? old.amount : 0) + (value.type === 'contribution' ? value.amount : 0), withdrawn: totals.withdrawn - (old.type === 'withdrawal' ? old.amount : 0) + (value.type === 'withdrawal' ? value.amount : 0) };
      response = { status: 200, body: { contribution: { id: String(contributionId), ...value, created_at: old.createdAt.toISOString(), updated_at: now.toISOString() }, goal: apiGoal({ ...goal, savedAmount: next, completedAt }, updatedTotals) } };
    });
    res.status(response.status).json(response.body);
  } finally { await session.endSession(); }
}));
router.delete('/:id/contributions/:contributionId', asyncHandler(async (req, res) => {
  const goalId = parseId(req.params.id, require('../database/mongo'));
  const contributionId = parseId(req.params.contributionId, require('../database/mongo'));
  if (!goalId || !contributionId) return res.status(400).json({ error: 'Invalid goal or contribution id.' });
  const db = getDb(), userId = userRef(req.session.userId), session = getClient().startSession();
  let response;
  try {
    await session.withTransaction(async () => {
      const goal = await db.collection('savingsGoals').findOne({ _id: goalId, userId }, { session });
      const old = await db.collection('savingsContributions').findOne({ _id: contributionId, goalId, userId }, { session });
      if (!goal || !old) { response = { status: 404, body: { error: 'Contribution record not found.' } }; return; }
      const { saved, totals } = await balanceOf(db, userId, goal, session);
      const next = round(saved - (old.type === 'contribution' ? old.amount : -old.amount));
      if (next < 0) { response = { status: 400, body: { error: 'Deleting this record would make the goal balance negative.' } }; return; }
      if (next > goal.targetAmount) { response = { status: 400, body: { error: 'Deleting this record would make the saved amount exceed the target.' } }; return; }
      await db.collection('savingsContributions').deleteOne({ _id: contributionId, goalId, userId }, { session });
      const completedAt = next >= goal.targetAmount ? goal.completedAt : null;
      await updateGoalBalance(db, goal, userId, next, { completedAt }, session);
      const updatedTotals = { contributed: totals.contributed - (old.type === 'contribution' ? old.amount : 0), withdrawn: totals.withdrawn - (old.type === 'withdrawal' ? old.amount : 0) };
      response = { status: 200, body: { ok: true, goal: apiGoal({ ...goal, savedAmount: next }, updatedTotals) } };
    });
    res.status(response.status).json(response.body);
  } finally { await session.endSession(); }
}));
module.exports = router;
module.exports.validateGoal = validateGoal;
module.exports.validateContribution = validateContribution;
module.exports.apiGoal = apiGoal;
module.exports.calculateBalance = calculateBalance;
