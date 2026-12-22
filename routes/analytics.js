const express = require('express');
const { getDb, userRef } = require('../database/mongo');
const asyncHandler = require('../middleware/asyncHandler');
const { validDate } = require('../lib/validation');
const router = express.Router();
const { formatPercent, formatMoney } = require('../lib/formatNumbers');
const { validatePreferredCurrency } = require('./settings');
const round = (value) => (Number.isFinite(Number(value)) ? Math.round(Number(value) * 100) / 100 : 0);
const INCOME_ONLY_CATEGORIES = ['Salary', 'Freelance', 'Business', 'Investments', 'Rental Income'];
const pctChange = (current, previous) => (previous === 0 ? null : round(((current - previous) / Math.abs(previous)) * 1000) / 10);
function shiftMonths(value, amount) {
  const [year, month, day] = value.split('-').map(Number);
  const first = new Date(Date.UTC(year, month - 1 + amount, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return `${first.getUTCFullYear()}-${String(first.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
}
function validateRange(query) {
  const now = new Date();
  const to = query.to || now.toISOString().slice(0, 10);
  const from = query.from || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  if (!validDate(from) || !validDate(to) || from > to) return null;
  const [sy, sm] = from.split('-').map(Number), [ey, em] = to.split('-').map(Number);
  const monthCount = (ey - sy) * 12 + em - sm + 1;
  return monthCount <= 120 ? { from, to, monthCount } : null;
}
function buildInsights({ totals, net, savingsRate, changePercent, expenseCategories, currency }) {
  const insights = [];
  if (totals.income === 0 && totals.expenses === 0) return ['No income or expenses are recorded in this date range yet.'];
  if (expenseCategories[0]) insights.push(`${expenseCategories[0].category} is your highest expense category at ${formatMoney(expenseCategories[0].total, currency)}.`);
  if (net < 0) insights.push(`Expenses exceeded recorded income by ${formatMoney(Math.abs(net), currency)} this period.`);
  else if (savingsRate !== null) insights.push(`You retained ${formatPercent(savingsRate)} of recorded income after expenses in this period.`);
  if (changePercent !== null) insights.push(`Expenses are ${formatPercent(Math.abs(changePercent))} ${changePercent > 0 ? 'higher' : changePercent < 0 ? 'lower' : 'unchanged'} than the comparable prior period.`);
  return insights;
}
async function totalsFor(db, userId, from, to) {
  const [incomeRows, expenseRows] = await Promise.all([
    db.collection('incomes').aggregate([{ $match: { userId, date: { $gte: from, $lte: to } } }, { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }]).toArray(),
    db.collection('expenses').aggregate([{ $match: { userId, date: { $gte: from, $lte: to } } }, { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }]).toArray(),
  ]);
  return { income: round(incomeRows[0]?.total ?? 0), expenses: round(expenseRows[0]?.total ?? 0), incomeCount: incomeRows[0]?.count || 0, expenseCount: expenseRows[0]?.count || 0 };
}
router.get('/', asyncHandler(async (req, res) => {
  const range = validateRange(req.query);
  if (!range) return res.status(400).json({ error: 'Choose a valid date range of 10 years or less.' });
  const userId = userRef(req.session.userId), db = getDb();
  const user = await db.collection('users').findOne({ _id: userId }, { projection: { preferredCurrency: 1 } });
  const currency = validatePreferredCurrency(user?.preferredCurrency) || 'USD';
  const totals = await totalsFor(db, userId, range.from, range.to);
  const net = round(totals.income - totals.expenses);
  const savingsRate = totals.income > 0 ? round(net / totals.income * 1000) / 10 : null;
  const [expenseRows, incomeRows, expenseCategories, incomeCategories] = await Promise.all([
    db.collection('expenses').aggregate([
      { $match: { userId, date: { $gte: range.from, $lte: range.to } } },
      { $group: { _id: { $substrBytes: ['$date', 0, 7] }, expenses: { $sum: '$amount' } } },
    ]).toArray(),
    db.collection('incomes').aggregate([
      { $match: { userId, date: { $gte: range.from, $lte: range.to } } },
      { $group: { _id: { $substrBytes: ['$date', 0, 7] }, income: { $sum: '$amount' } } },
    ]).toArray(),
    db.collection('expenses').aggregate([{ $match: { userId, date: { $gte: range.from, $lte: range.to }, category: { $nin: INCOME_ONLY_CATEGORIES } } }, { $group: { _id: '$category', total: { $sum: '$amount' } } }, { $sort: { total: -1 } }]).toArray(),
    db.collection('incomes').aggregate([{ $match: { userId, date: { $gte: range.from, $lte: range.to } } }, { $group: { _id: '$category', total: { $sum: '$amount' } } }, { $sort: { total: -1 } }]).toArray(),
  ]);
  const months = new Map();
  for (const row of expenseRows) months.set(row._id, { income: 0, expenses: round(row.expenses) });
  for (const row of incomeRows) months.set(row._id, { ...(months.get(row._id) || { income: 0, expenses: 0 }), income: round(row.income) });
  const [startYear, startMonth] = range.from.split('-').map(Number);
  const monthly = Array.from({ length: range.monthCount }, (_, i) => {
    const date = new Date(Date.UTC(startYear, startMonth - 1 + i, 1));
    const year = date.getUTCFullYear(), month = date.getUTCMonth() + 1;
    const row = months.get(`${year}-${String(month).padStart(2, '0')}`) || { income: 0, expenses: 0 };
    return { year, month, income: round(row.income), expenses: round(row.expenses), net: round(row.income - row.expenses) };
  });
  const previousFrom = shiftMonths(range.from, -range.monthCount), previousTo = shiftMonths(range.to, -range.monthCount);
  const previous = await totalsFor(db, userId, previousFrom, previousTo);
  const previousNet = round(previous.income - previous.expenses);
  const changePercent = pctChange(totals.expenses, previous.expenses);
  const expenseCategoriesOut = expenseCategories.map((row) => ({ category: row._id, total: round(row.total) }));
  const incomeCategoriesOut = incomeCategories.map((row) => ({ category: row._id, total: round(row.total) }));
  const insights = buildInsights({ totals, net, savingsRate, changePercent, expenseCategories: expenseCategoriesOut, currency });
  res.json({
    range: { from: range.from, to: range.to },
    totals: { ...totals, net, savingsRate },
    monthly,
    expenseCategories: expenseCategoriesOut,
    incomeCategories: incomeCategoriesOut,
    comparison: {
      hasPreviousData: previous.incomeCount + previous.expenseCount > 0,
      previousIncomeCount: previous.incomeCount,
      previousExpenseCount: previous.expenseCount,
      from: previousFrom,
      to: previousTo,
      income: previous.income,
      expenses: previous.expenses,
      net: previousNet,
      changePercent,
      current: { from: range.from, to: range.to, income: totals.income, expenses: totals.expenses, net },
      previous: { from: previousFrom, to: previousTo, income: previous.income, expenses: previous.expenses, net: previousNet },
      diff: {
        income: round(totals.income - previous.income),
        expenses: round(totals.expenses - previous.expenses),
        net: round(net - previousNet),
      },
      percent: {
        income: pctChange(totals.income, previous.income),
        expenses: changePercent,
        net: pctChange(net, previousNet),
      },
    },
    insights,
    hasData: totals.income > 0 || totals.expenses > 0,
  });
}));
module.exports = router;
module.exports.validateRange = validateRange;
module.exports.shiftMonths = shiftMonths;
module.exports.buildInsights = buildInsights;
