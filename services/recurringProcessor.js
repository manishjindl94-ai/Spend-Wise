const { getDb, getClient } = require('../database/mongo');

const configuredMax = Number(process.env.RECURRING_MAX_OCCURRENCES_PER_SCHEDULE);
const DEFAULT_MAX_OCCURRENCES_PER_SCHEDULE = Number.isInteger(configuredMax) && configuredMax > 0 ? Math.min(configuredMax, 500) : 100;
const MAX_SCHEDULES_PER_RUN = 100;

function utcDate(year, month, day) { const d = new Date(Date.UTC(year, month - 1, day)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`; }
function dateParts(value) { const [year, month, day] = value.split('-').map(Number); return { year, month, day }; }
function daysInMonth(year, month) { return new Date(Date.UTC(year, month, 0)).getUTCDate(); }
function nextDate(schedule, current) {
  const { year, month, day } = dateParts(current);
  if (schedule.frequency === 'daily') return utcDate(year, month, day + 1);
  if (schedule.frequency === 'weekly') return utcDate(year, month, day + 7);
  if (schedule.frequency === 'monthly') { const m = month === 12 ? 1 : month + 1, y = month === 12 ? year + 1 : year; return utcDate(y, m, Math.min(schedule.anchorDay, daysInMonth(y, m))); }
  return utcDate(year + 1, schedule.anchorMonth, Math.min(schedule.anchorDay, daysInMonth(year + 1, schedule.anchorMonth)));
}
async function processSchedule(scheduleId, today, maxOccurrences = DEFAULT_MAX_OCCURRENCES_PER_SCHEDULE) {
  const db = getDb(), session = getClient().startSession(); let count = 0;
  try {
    await session.withTransaction(async () => {
      // The driver may retry this callback after a transient transaction error.
      // Count only the writes in the attempt that ultimately commits.
      count = 0;
      let schedule = await db.collection('recurringTransactions').findOne({ _id: scheduleId, status: 'active' }, { session });
      let handled = 0;
      while (schedule?.status === 'active' && schedule.nextDueDate <= today && handled < maxOccurrences) {
        const dueDate = schedule.nextDueDate;
        if (schedule.endDate && dueDate > schedule.endDate) {
          const result = await db.collection('recurringTransactions').updateOne({ _id: schedule._id, status: 'active', nextDueDate: dueDate }, { $set: { status: 'completed', updatedAt: new Date() } }, { session });
          if (result.matchedCount !== 1) throw new Error('Schedule changed while processing.');
          break;
        }
        const occurrence = await db.collection('recurringOccurrences').findOne({ scheduleId: schedule._id, dueDate }, { session });
        if (!occurrence) {
          const now = new Date();
          const collection = schedule.type === 'income' ? 'incomes' : 'expenses';
          const transaction = { userId: schedule.userId, title: schedule.title, amount: schedule.amount, category: schedule.category, date: dueDate, description: schedule.description || null, createdAt: now, recurringScheduleId: schedule._id };
          const result = await db.collection(collection).insertOne(transaction, { session });
          await db.collection('recurringOccurrences').insertOne({ userId: schedule.userId, scheduleId: schedule._id, dueDate, transactionType: schedule.type, transactionId: result.insertedId, createdAt: now }, { session });
          count += 1;
        }
        const following = nextDate(schedule, dueDate);
        const completed = Boolean(schedule.endDate && following > schedule.endDate);
        const advanced = await db.collection('recurringTransactions').updateOne({ _id: schedule._id, status: 'active', nextDueDate: dueDate }, { $set: { nextDueDate: following, status: completed ? 'completed' : 'active', updatedAt: new Date() } }, { session });
        if (advanced.matchedCount !== 1) throw new Error('Schedule changed while processing.');
        handled += 1;
        schedule = { ...schedule, nextDueDate: following, status: completed ? 'completed' : 'active' };
      }
    });
  } finally { await session.endSession(); }
  return count;
}
async function processDueSchedules({ today = new Date().toISOString().slice(0, 10), scheduleId, maxOccurrencesPerSchedule = DEFAULT_MAX_OCCURRENCES_PER_SCHEDULE } = {}) {
  if (!Number.isInteger(maxOccurrencesPerSchedule) || maxOccurrencesPerSchedule < 1) throw new TypeError('maxOccurrencesPerSchedule must be a positive integer.');
  const filter = { status: 'active', nextDueDate: { $lte: today } };
  if (scheduleId) filter._id = scheduleId;
  const schedules = await getDb().collection('recurringTransactions').find(filter).sort({ nextDueDate: 1, _id: 1 }).limit(scheduleId ? 1 : MAX_SCHEDULES_PER_RUN).toArray();
  let count = 0;
  for (const schedule of schedules) {
    try { count += await processSchedule(schedule._id, today, maxOccurrencesPerSchedule); }
    catch (error) { if (error.code !== 11000) console.error(`Recurring schedule ${schedule._id} could not be processed:`, error.message); }
  }
  return count;
}
module.exports = { processDueSchedules, processSchedule, nextDate, utcDate, daysInMonth, DEFAULT_MAX_OCCURRENCES_PER_SCHEDULE, MAX_SCHEDULES_PER_RUN };
