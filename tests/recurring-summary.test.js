const { test } = require('node:test')
const assert = require('node:assert/strict')

test('monthly commitment estimates active expenses by cadence only', async () => {
  const { recurringSummary, scheduleTitle } = await import('../client/src/lib/recurringSummary.js')
  const expense = (frequency, amount, status = 'active') => ({ type: 'expense', frequency, amount, status })
  const result = recurringSummary([
    expense('daily', 12), expense('weekly', 84), expense('monthly', 100), expense('yearly', 120),
    expense('monthly', 500, 'paused'), expense('irregular', 10),
    { type: 'income', status: 'active', frequency: 'monthly', amount: 500 },
  ])
  assert.deepEqual(result, { active: 6, outflow: 840.5, unknownExpenses: 1 })
  assert.equal(scheduleTitle('  rent   payment '), 'Rent payment')
  assert.equal(scheduleTitle('AWS hosting'), 'AWS hosting')
})
