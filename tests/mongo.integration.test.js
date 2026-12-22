const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { MongoClient, ObjectId } = require('mongodb');

const testUri = process.env.MONGODB_TEST_URI;

test('MongoDB replica-set API integration and user isolation', { skip: !testUri && 'Set MONGODB_TEST_URI to a disposable MongoDB replica-set URI.' }, async (t) => {
  // 7-byte prefix + 30 hex chars (120 random bits) = 37 bytes, below
  // MongoDB's 38-byte database-name limit and distinct from `spendwise`.
  const dbName = `swtest_${randomBytes(15).toString('hex')}`;
  process.env.MONGODB_URI = testUri;
  process.env.MONGODB_DB_NAME = dbName;
  process.env.SESSION_SECRET = 'integration-test-session-secret-32-chars-min';
  const client = new MongoClient(testUri, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  t.after(async () => {
    try {
      await client.db(dbName).dropDatabase();
    } finally {
      await client.close();
    }
  });
  const hello = await client.db('admin').command({ hello: 1 });
  assert.ok(hello.setName, 'Mongo integration tests require a replica set for transaction coverage.');
  const { start, stop } = require('../server');
  let runningServer;
  let cookie = '';
  t.after(async () => {
    await stop().catch(() => {});
  });
  runningServer = await start({ port: 0, background: false });
  const base = `http://127.0.0.1:${runningServer.address().port}`;
  async function request(path, options = {}) {
    const headers = { ...(options.body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), ...options.headers };
    const response = await fetch(`${base}${path}`, { ...options, headers, body: options.body ? JSON.stringify(options.body) : undefined });
    const setCookies = response.headers.getSetCookie?.() || [];
    if (setCookies.length) cookie = setCookies.at(-1).split(';')[0];
    return { response, body: response.headers.get('content-type')?.includes('application/json') ? await response.json() : await response.text() };
  }
  const first = await request('/api/auth/register', { method: 'POST', body: { name: 'Test One', email: 'one@example.test', password: 'password-one-123' } });
  assert.equal(first.response.status, 201);
  const firstId = first.body.user.id;
  assert.equal(first.body.user.preferredCurrency, 'USD');
  const { getDb } = require('../database/mongo');
  await getDb().collection('users').updateOne({ _id: new ObjectId(firstId) }, { $unset: { preferredCurrency: '' } });
  assert.equal((await request('/api/auth/me')).body.user.preferredCurrency, 'USD', 'existing users without a preference default to USD');
  const savedCurrency = await request('/api/settings', { method: 'PUT', body: { preferredCurrency: 'INR' } });
  assert.equal(savedCurrency.response.status, 200);
  assert.equal(savedCurrency.body.preferredCurrency, 'INR');
  assert.equal((await request('/api/auth/me')).body.user.preferredCurrency, 'INR');
  const aed = await request('/api/settings', { method: 'PUT', body: { preferredCurrency: 'AED' } });
  assert.equal(aed.response.status, 200);
  assert.equal(aed.body.preferredCurrency, 'AED');
  const storedUser = await getDb().collection('users').findOne({ _id: new ObjectId(firstId) });
  assert.equal(storedUser.preferredCurrency, 'AED');
  assert.equal((await request('/api/auth/me')).body.user.preferredCurrency, 'AED', 'refresh restores AED');

  assert.equal((await request('/api/settings', { method: 'PUT', body: { preferredCurrency: 'NZD' } })).response.status, 400);
  const tooLongUtf8Password = await request('/api/auth/register', { method: 'POST', body: { name: 'Test UTF8', email: 'utf8@example.test', password: '😀'.repeat(19) } });
  assert.equal(tooLongUtf8Password.response.status, 400);
  assert.match(tooLongUtf8Password.body.error, /72 bytes.*UTF-8/);
  assert.equal((await request('/api/auth/me')).body.user.id, firstId);
  const expense = await request('/api/expenses', { method: 'POST', body: { title: 'Test lunch', amount: 25, category: 'Food', date: '2025-03-01' } });
  assert.equal(expense.response.status, 201);
  const expenseId = expense.body.expense.id;
  assert.equal((await request('/api/settings', { method: 'PUT', body: { preferredCurrency: 'CAD' } })).body.preferredCurrency, 'CAD');
  const amountAfterCurrencyChange = await request('/api/expenses');
  assert.equal(amountAfterCurrencyChange.body.expenses[0].amount, 25, 'currency preference must not change stored numerical amounts');
  assert.equal((await request('/api/settings', { method: 'PUT', body: { preferredCurrency: 'INR' } })).body.preferredCurrency, 'INR');
  assert.equal((await request('/api/expenses?page=1&pageSize=1')).body.total, 1);
  assert.equal((await request('/api/expenses?page=1&pageSize=1000')).response.status, 400);
  const second = await request('/api/auth/register', { method: 'POST', body: { name: 'Test Two', email: 'two@example.test', password: 'password-two-123' } });
  assert.equal(second.response.status, 201);
  assert.equal(second.body.user.preferredCurrency, 'USD');
  assert.equal((await request('/api/settings', { method: 'PUT', body: { preferredCurrency: 'EUR' } })).body.preferredCurrency, 'EUR');
  assert.notEqual(second.body.user.id, firstId);
  const secondId = second.body.user.id;
  assert.equal((await request('/api/expenses')).body.total, 0);
  assert.equal((await request(`/api/expenses/${expenseId}`, { method: 'PUT', body: { title: 'Stolen', amount: 25, category: 'Food', date: '2025-03-01' } })).response.status, 404);
  assert.equal((await request(`/api/expenses/${expenseId}`, { method: 'DELETE' })).response.status, 404);
  const budget = await request('/api/budget', { method: 'PUT', body: { month: 3, year: 2025, amount: 100 } });
  assert.equal(budget.body.budget.budget, 100);
  const categoryBudget = await request('/api/category-budgets', { method: 'POST', body: { category: 'Food', month: 3, year: 2025, amount: 60 } });
  assert.equal(categoryBudget.response.status, 201);
  const goal = await request('/api/goals', { method: 'POST', body: { title: 'Emergency', target_amount: 100, saved_amount: 10 } });
  assert.equal(goal.response.status, 201);
  const goalId = goal.body.goal.id;
  assert.equal((await request(`/api/goals/${goalId}/contributions`, { method: 'POST', body: { type: 'withdrawal', amount: 11, date: '2025-03-02' } })).response.status, 400);
  const contribution = await request(`/api/goals/${goalId}/contributions`, { method: 'POST', body: { type: 'contribution', amount: 20, date: '2025-03-02' } });
  assert.equal(contribution.response.status, 201);
  const contributionId = contribution.body.contribution.id;
  assert.equal((await request(`/api/goals/${goalId}/contributions/${contributionId}`, { method: 'PUT', body: { type: 'contribution', amount: 15, date: '2025-03-02' } })).body.goal.saved_amount, 25);
  assert.equal((await request(`/api/goals/${goalId}/contributions/${contributionId}`, { method: 'DELETE' })).body.goal.saved_amount, 10);
  const firstLoginAgain = await request('/api/auth/login', { method: 'POST', body: { email: 'one@example.test', password: 'password-one-123' } });
  assert.equal(firstLoginAgain.body.user.preferredCurrency, 'INR');
  assert.equal((await request('/api/auth/me')).body.user.preferredCurrency, 'INR');
  const outsiderGoal = await request(`/api/goals/${goalId}/contributions`);
  assert.equal(outsiderGoal.response.status, 404);
  assert.equal((await request('/api/analytics?from=2025-03-01&to=2025-03-31')).body.totals.expenses, 25);
  const income = await request('/api/income', { method: 'POST', body: { title: 'Test pay', amount: 200, category: 'Salary', date: '2025-03-01' } });
  assert.equal(income.response.status, 201);
  assert.equal((await request('/api/reports/preview?month=3&year=2025')).body.net, 175);
  const csvReport = await request('/api/reports/csv?type=transactions&month=3&year=2025');
  assert.match(csvReport.body, /Test lunch/);
  assert.match(csvReport.body, /Test pay/);
  assert.match(csvReport.body, /Currency/);
  assert.match(csvReport.body, /INR/);
  const pdfReport = await request('/api/reports/pdf?month=3&year=2025');
  assert.match(pdfReport.body, /^%PDF-/);
  assert.equal((await request('/health')).body.status, 'ok');
  const persistedSession = await getDb().collection('sessions').findOne({});
  assert.ok(persistedSession, 'authentication should persist the session in MongoDB');
  const { processDueSchedules } = require('../services/recurringProcessor');
  const dashboardScheduleId = new ObjectId(), secondUserId = new ObjectId(secondId);
  const dueDate = new Date().toISOString().slice(0, 10);
  await getDb().collection('recurringTransactions').insertOne({ _id: dashboardScheduleId, userId: secondUserId, type: 'expense', title: 'Other user due expense', amount: 20, category: 'Other', frequency: 'daily', startDate: dueDate, endDate: dueDate, nextDueDate: dueDate, anchorDay: Number(dueDate.slice(8, 10)), anchorMonth: Number(dueDate.slice(5, 7)), status: 'active', createdAt: new Date(), updatedAt: new Date() });
  const dashboardRead = await request('/api/dashboard');
  assert.equal(dashboardRead.response.status, 200);
  const untouchedSchedule = await getDb().collection('recurringTransactions').findOne({ _id: dashboardScheduleId });
  assert.equal(untouchedSchedule.status, 'active');
  assert.equal(untouchedSchedule.nextDueDate, dueDate);
  assert.equal(await getDb().collection('recurringOccurrences').countDocuments({ scheduleId: dashboardScheduleId }), 0);
  assert.equal(await getDb().collection('expenses').countDocuments({ userId: secondUserId, recurringScheduleId: dashboardScheduleId }), 0);
  const scheduleId = new ObjectId(), userId = new ObjectId(firstId);
  await getDb().collection('recurringTransactions').insertOne({ _id: scheduleId, userId, type: 'expense', title: 'Month end', amount: 50, category: 'Other', frequency: 'monthly', anchorDay: 31, anchorMonth: 1, startDate: '2024-01-31', endDate: '2024-03-31', nextDueDate: '2024-01-31', status: 'active', createdAt: new Date(), updatedAt: new Date() });
  assert.equal(await processDueSchedules({ today: '2024-04-01', scheduleId }), 3);
  assert.equal(await processDueSchedules({ today: '2024-04-01', scheduleId }), 0);
  assert.equal(await getDb().collection('recurringOccurrences').countDocuments({ scheduleId }), 3);
  const generatedExpense = await getDb().collection('expenses').findOne({ recurringScheduleId: scheduleId });
  assert.equal(String(generatedExpense.userId), firstId);
  assert.equal((await getDb().collection('recurringTransactions').findOne({ _id: scheduleId })).status, 'completed');
  await request('/api/auth/logout', { method: 'POST' });
  assert.equal((await request('/api/auth/me')).response.status, 401);
});
