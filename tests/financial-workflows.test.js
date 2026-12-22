const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ObjectId } = require('mongodb');

test('budget summaries use expense totals within the selected month and retain overspending', async (t) => {
  const mongo = require('../database/mongo');
  const original = mongo.getDb;
  const userId = new ObjectId();
  const expenses = [
    { date: '2025-02-01', category: 'Food', amount: 70 },
    { date: '2025-02-28', category: 'Food', amount: 50 },
    { date: '2025-03-01', category: 'Food', amount: 90 },
  ];
  const matches = (filter) => expenses.filter((row) => row.date >= filter.date.$gte && row.date < filter.date.$lt);
  const db = { collection(name) {
    if (name === 'budgets') return { findOne: async () => ({ amount: 100 }) };
    if (name === 'categoryBudgets') return { find: () => ({ sort() { return this; }, toArray: async () => [{ _id: 'a', category: 'Food', amount: 80 }] }) };
    assert.equal(name, 'expenses');
    return { aggregate(pipeline) { return { toArray: async () => {
      const rows = matches(pipeline[0].$match);
      return pipeline[1].$group._id === null
        ? [{ spent: rows.reduce((sum, row) => sum + row.amount, 0), count: rows.length }]
        : [{ _id: 'Food', spent: rows.reduce((sum, row) => sum + row.amount, 0) }];
    } }; } };
  } };
  mongo.getDb = () => db;
  t.after(() => { mongo.getDb = original; });
  const load = (path) => { delete require.cache[require.resolve(path)]; return require(path); };
  const monthly = load('../routes/budget');
  const category = load('../routes/categoryBudgets');
  const summary = await monthly.monthSummary(String(userId), 2, 2025);
  assert.equal(summary.spent, 120);
  assert.equal(summary.remaining, -20);
  assert.equal(summary.percent, 120);
  assert.equal(summary.status, 'exceeded');
  const [item] = await category.listFor(String(userId), 2, 2025);
  assert.equal(item.spent, 120);
  assert.equal(item.remaining, -40);
  assert.equal(item.percent, 150);
  assert.equal(item.status, 'exceeded');
});

test('recurring counts only the committed attempt when a transaction retries', async (t) => {
  const mongo = require('../database/mongo');
  const originalDb = mongo.getDb, originalClient = mongo.getClient;
  let schedule, transactions, occurrences;
  function reset() {
    schedule = { _id: 'schedule', userId: 'user', type: 'expense', title: 'Rent', amount: 10, category: 'Other', frequency: 'daily', nextDueDate: '2025-01-01', endDate: '2025-01-02', status: 'active' };
    transactions = []; occurrences = [];
  }
  reset();
  const db = { collection(name) {
    if (name === 'recurringTransactions') return {
      findOne: async () => schedule.status === 'active' ? { ...schedule } : null,
      updateOne: async (_filter, update) => { Object.assign(schedule, update.$set); return { matchedCount: 1 }; },
    };
    if (name === 'recurringOccurrences') return {
      findOne: async ({ dueDate }) => occurrences.find((row) => row.dueDate === dueDate),
      insertOne: async (row) => { occurrences.push(row); },
    };
    assert.equal(name, 'expenses');
    return { insertOne: async (row) => { transactions.push(row); return { insertedId: transactions.length }; } };
  } };
  mongo.getDb = () => db;
  mongo.getClient = () => ({ startSession: () => ({
    async withTransaction(callback) { await callback(); reset(); await callback(); },
    async endSession() {},
  }) });
  t.after(() => { mongo.getDb = originalDb; mongo.getClient = originalClient; });
  const path = require.resolve('../services/recurringProcessor');
  delete require.cache[path];
  const { processSchedule } = require(path);
  assert.equal(await processSchedule('schedule', '2025-01-02'), 2);
  assert.equal(transactions.length, 2);
  assert.equal(occurrences.length, 2);
  assert.equal(schedule.status, 'completed');
});
