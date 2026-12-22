const express = require('express');
const { getDb, userRef } = require('../database/mongo');
const { monthSummary } = require('./budget');
const { listFor: categoryBudgetList } = require('./categoryBudgets');
const { calculateSummary } = require('../lib/dashboardSummary');
const asyncHandler = require('../middleware/asyncHandler');
const router = express.Router();
const pad = (n) => String(n).padStart(2, '0');
const round = (n) => Number.isFinite(Number(n)) ? Math.round(Number(n) * 100) / 100 : 0;
const INCOME_ONLY_CATEGORIES = ['Salary', 'Freelance', 'Business', 'Investments', 'Rental Income'];

router.get('/', asyncHandler(async (req, res) => {
  const userId = userRef(req.session.userId);
  const db = getDb();
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const budgetSummary = await monthSummary(String(userId), month, year);
  const start = `${year}-${pad(month)}-01`;
  const next = month === 12 ? `${year + 1}-01-01` : `${year}-${pad(month + 1)}-01`;
  const [incomeTotals, byCategory, recent, incomeRecent, expenseRecent] = await Promise.all([
    db.collection('incomes').aggregate([
      { $match: { userId, date: { $gte: start, $lt: next } } },
      { $group: { _id: null, income: { $sum: '$amount' } } },
    ]).toArray(),
    db.collection('expenses').aggregate([
      { $match: { userId, date: { $gte: start, $lt: next }, category: { $nin: INCOME_ONLY_CATEGORIES } } },
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
      { $sort: { total: -1 } },
    ]).toArray(),
    db.collection('expenses').find({ userId }).sort({ date: -1, _id: -1 }).limit(6).toArray(),
    db.collection('incomes').find({ userId }).sort({ date: -1, _id: -1 }).limit(8).toArray(),
    db.collection('expenses').find({ userId }).sort({ date: -1, _id: -1 }).limit(8).toArray(),
  ]);
  const income = round(incomeTotals[0]?.income ?? 0);
  const summary = calculateSummary({ income, spent: budgetSummary.spent, budget: budgetSummary.budget, count: budgetSummary.count, month, year });

  const sixMonthsBack = new Date(year, month - 6, 1);
  const first = `${sixMonthsBack.getFullYear()}-${pad(sixMonthsBack.getMonth() + 1)}-01`;
  const monthly = await db.collection('expenses').aggregate([
    { $match: { userId, date: { $gte: first } } },
    { $group: { _id: { $substrBytes: ['$date', 0, 7] }, expenses: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]).toArray();
  const incomeMonthly = await db.collection('incomes').aggregate([
    { $match: { userId, date: { $gte: first } } },
    { $group: { _id: { $substrBytes: ['$date', 0, 7] }, income: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]).toArray();
  const totalsByMonth = new Map();
  for (const item of monthly) totalsByMonth.set(item._id, { expenses: round(item.expenses), income: 0, expenseCount: item.count, incomeCount: 0 });
  for (const item of incomeMonthly) totalsByMonth.set(item._id, { ...(totalsByMonth.get(item._id) || { expenses: 0, expenseCount: 0 }), income: round(item.income), incomeCount: item.count });
  const trend = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(year, month - 1 - i, 1);
    const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    const item = totalsByMonth.get(key) || { income: 0, expenses: 0 };
    trend.push({ year: d.getFullYear(), month: d.getMonth() + 1, total: round(item.expenses), expenses: round(item.expenses), income: round(item.income), net: round(item.income - item.expenses), expenseCount: item.expenseCount || 0, incomeCount: item.incomeCount || 0 });
  }
  const recentTransactions = [
    ...expenseRecent.map((item) => ({ ...item, type: 'expense', amount: -Math.abs(round(item.amount)) })),
    ...incomeRecent.map((item) => ({ ...item, type: 'income', amount: round(item.amount) })),
  ].sort((a, b) => b.date.localeCompare(a.date) || String(b._id).localeCompare(String(a._id))).slice(0, 8).map(({ _id, userId: owner, createdAt, updatedAt, ...row }) => ({ ...row, id: String(_id) }));
  const categoryBudgets = await categoryBudgetList(String(userId), month, year);
  const today = new Date().toISOString().slice(0, 10);
  const upcomingRecurring = await db.collection('recurringTransactions').find({ userId, status: 'active', nextDueDate: { $gte: today } })
    .sort({ nextDueDate: 1, _id: 1 }).limit(5).toArray();
  res.json({
    summary,
    byCategory: byCategory.map((row) => ({ category: row._id, total: round(row.total) })),
    recent: recent.map(({ _id, userId: owner, ...row }) => ({ ...row, id: String(_id) })),
    recentTransactions: recentTransactions.map((row) => ({ id: row.id, type: row.type, title: row.title, amount: row.amount, category: row.category, date: row.date })),
    trend,
    categoryBudgetAlerts: categoryBudgets.filter((item) => ['warning', 'exceeded'].includes(item.status)),
    upcomingRecurring: upcomingRecurring.map((item) => ({ id: String(item._id), type: item.type, title: item.title, amount: round(item.amount), category: item.category, frequency: item.frequency, next_due_date: item.nextDueDate, status: item.status })),
  });
}));
module.exports = router;
