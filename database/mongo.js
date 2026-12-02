const { MongoClient, ObjectId } = require('mongodb');

let client;
let database;

async function ensureIndexes(db = database) {
  if (!db) throw new Error('MongoDB is not connected.');
  const specs = {
    users: [[{ email: 1 }, { unique: true, name: 'uniq_user_email' }], [{ sourceId: 1 }, { unique: true, sparse: true, name: 'uniq_user_source' }]],
    expenses: [[{ userId: 1, date: -1 }, { name: 'idx_expenses_user_date' }], [{ userId: 1, category: 1, date: -1 }, { name: 'idx_expenses_user_category_date' }], [{ sourceId: 1 }, { unique: true, sparse: true, name: 'uniq_expense_source' }]],
    budgets: [[{ userId: 1, year: 1, month: 1 }, { unique: true, name: 'uniq_overall_budget_user_period' }]],
    savingsGoals: [[{ userId: 1, createdAt: -1 }, { name: 'idx_goals_user_created' }], [{ sourceId: 1 }, { unique: true, sparse: true, name: 'uniq_goal_source' }]],
    savingsContributions: [[{ userId: 1, goalId: 1, date: -1, createdAt: -1, _id: -1 }, { name: 'idx_contributions_user_goal_history' }], [{ userId: 1, date: 1, createdAt: 1, _id: 1 }, { name: 'idx_contributions_user_timeline' }], [{ sourceId: 1 }, { unique: true, sparse: true, name: 'uniq_contribution_source' }]],
    incomes: [[{ userId: 1, date: -1 }, { name: 'idx_incomes_user_date' }], [{ userId: 1, category: 1, date: -1 }, { name: 'idx_incomes_user_category_date' }], [{ sourceId: 1 }, { unique: true, sparse: true, name: 'uniq_income_source' }]],
    categoryBudgets: [[{ userId: 1, category: 1, month: 1, year: 1 }, { unique: true, name: 'uniq_category_budget_user_period' }], [{ userId: 1, year: 1, month: 1 }, { name: 'idx_category_budgets_user_period' }], [{ sourceId: 1 }, { unique: true, sparse: true, name: 'uniq_category_budget_source' }]],
    recurringTransactions: [[{ userId: 1, status: 1, nextDueDate: 1 }, { name: 'idx_recurring_user_status_due' }], [{ status: 1, nextDueDate: 1, _id: 1 }, { name: 'idx_recurring_global_due' }], [{ sourceId: 1 }, { unique: true, sparse: true, name: 'uniq_recurring_source' }]],
    recurringOccurrences: [[{ scheduleId: 1, dueDate: 1 }, { unique: true, name: 'uniq_recurring_schedule_due' }], [{ userId: 1, dueDate: -1 }, { name: 'idx_occurrences_user_date' }], [{ sourceId: 1 }, { unique: true, sparse: true, name: 'uniq_occurrence_source' }]],
  };
  for (const [collection, indexes] of Object.entries(specs)) {
    for (const [key, options] of indexes) await db.collection(collection).createIndex(key, options);
  }
}

async function connectMongo({ uri = process.env.MONGODB_URI, dbName = process.env.MONGODB_DB_NAME } = {}) {
  if (!uri) throw new Error('MONGODB_URI is required. Set it to your MongoDB Atlas connection string.');
  if (client) return { client, db: database };
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000, appName: 'SpendWise' });
  try {
    await client.connect();
    database = dbName ? client.db(dbName) : client.db();
    await database.command({ ping: 1 });
    await ensureIndexes(database);
    return { client, db: database };
  } catch (error) {
    await client.close().catch(() => {});
    client = undefined;
    database = undefined;
    throw error;
  }
}
function getDb() {
  if (!database) throw new Error('MongoDB is not connected.');
  return database;
}
function getClient() {
  if (!client) throw new Error('MongoDB is not connected.');
  return client;
}
async function closeMongo() {
  if (client) await client.close();
  client = undefined;
  database = undefined;
}
function objectId(value) {
  return ObjectId.isValid(value) ? new ObjectId(String(value)) : null;
}
function idString(value) { return value instanceof ObjectId ? value.toHexString() : value == null ? null : String(value); }
function userRef(userId) {
  const id = objectId(userId);
  if (!id) throw new Error('Invalid user id.');
  return id;
}
module.exports = { connectMongo, ensureIndexes, getDb, getClient, closeMongo, objectId, idString, userRef, ObjectId };
