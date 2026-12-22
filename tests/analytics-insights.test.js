const { test } = require('node:test')
const assert = require('node:assert/strict')
const { buildInsights } = require('../routes/analytics')

test('overspending insights show the absolute difference in the account currency', () => {
  const insights = buildInsights({
    totals: { income: 100, expenses: 435134.02 },
    net: -435034.02, savingsRate: -435034.02, changePercent: null,
    expenseCategories: [], currency: 'INR',
  })
  assert.deepEqual(insights, ['Expenses exceeded recorded income by \u20b9435,034.02 this period.'])
  assert.deepEqual(buildInsights({
    totals: { income: 0, expenses: 50 }, net: -50, savingsRate: null,
    changePercent: null, expenseCategories: [], currency: 'EUR',
  }), ['Expenses exceeded recorded income by \u20ac50.00 this period.'])
})

test('positive savings still uses the existing rate and empty periods remain neutral', () => {
  assert.deepEqual(buildInsights({
    totals: { income: 100, expenses: 25 }, net: 75, savingsRate: 75,
    changePercent: null, expenseCategories: [], currency: 'USD',
  }), ['You retained 75% of recorded income after expenses in this period.'])
  assert.deepEqual(buildInsights({
    totals: { income: 0, expenses: 0 }, net: 0, savingsRate: null,
    changePercent: null, expenseCategories: [], currency: 'USD',
  }), ['No income or expenses are recorded in this date range yet.'])
})
