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

test('chart ticks distinguish small, negative and large currency values', async () => {
  const { chartScale } = await import('../client/src/lib/chartData.js')
  const { moneyAxis, setCurrency, displayDate, monthDate } = await import('../client/src/lib/format.js')
  try {
    for (const currency of ['USD', 'JPY', 'AED']) {
      setCurrency(currency)
      for (const values of [[0.01, 0.02], [-0.02, 0.01], [-8000, -200], [0, 0], [10000000, 20000000]]) {
        const scale = chartScale(values)
        assert.ok(scale.domain[0] <= Math.min(...values))
        assert.ok(scale.domain[1] >= Math.max(...values))
        const labels = scale.ticks.map(value => moneyAxis(value, scale.step))
        assert.equal(new Set(labels).size, labels.length)
      }
    }
    assert.equal(displayDate('2025-03-01'), 'Mar 1, 2025')
    assert.equal(monthDate(2025, 3), 'Mar 2025')
  } finally { setCurrency('USD') }
})
