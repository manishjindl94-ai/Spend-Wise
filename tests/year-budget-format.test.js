const { test } = require('node:test')
const assert = require('node:assert/strict')

test('budget usage always displays one decimal without capping the value', async () => {
  const { budgetPercent } = await import('../client/src/lib/budgetFormat.js')
  assert.equal(budgetPercent(40), '40.0%')
  assert.equal(budgetPercent(25.56), '25.6%')
  assert.equal(budgetPercent(150.25), '150.3%')
  assert.equal(budgetPercent(NaN), '0.0%')
})
