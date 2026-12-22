const { test } = require('node:test')
const assert = require('node:assert/strict')

test('year choices retain the selection and prefer recorded years', async () => {
  const { availableTransactionYears } = await import('../client/src/lib/unifiedTransactions.js')
  assert.deepEqual(availableTransactionYears(['2024', '2022', '2024'], '2023', 2025), ['2024', '2023', '2022'])
  assert.deepEqual(availableTransactionYears([], ''), [])
  assert.deepEqual(availableTransactionYears([], '2020', 2025), ['2020'])
})

test('budget usage always displays one decimal without capping the value', async () => {
  const { budgetPercent } = await import('../client/src/lib/budgetFormat.js')
  assert.equal(budgetPercent(40), '40.0%')
  assert.equal(budgetPercent(25.56), '25.6%')
  assert.equal(budgetPercent(150.25), '150.3%')
  assert.equal(budgetPercent(NaN), '0.0%')
})
