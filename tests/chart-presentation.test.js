const { test } = require('node:test')
const assert = require('node:assert/strict')

test('recorded trends exclude missing months and preserve zero or negative net values', async () => {
  const { monthHasRecords, recordedTrend } = await import('../client/src/lib/chartData.js')
  const points = [
    { income: 0, expenses: 0, incomeCount: 0, expenseCount: 0 },
    { income: 10, expenses: 20, incomeCount: 1, expenseCount: 1 },
    { income: 20, expenses: 20, incomeCount: 1, expenseCount: 1 },
  ]
  assert.equal(monthHasRecords(points[0]), false)
  assert.deepEqual(recordedTrend(points, 'net'), [-10, 0])
  assert.deepEqual(recordedTrend(points, 'expenses'), [20, 20])
  assert.deepEqual(recordedTrend([...points, points[0]], 'net'), [])
  assert.equal(monthHasRecords({ income: 0, expenses: 0, incomeCount: 1, expenseCount: 0 }), true)
})
