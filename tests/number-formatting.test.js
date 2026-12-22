const { test } = require('node:test')
const assert = require('node:assert/strict')
const { percentNumber, formatPercent } = require('../lib/formatNumbers')

test('percent displays use at most two decimals without floating point artifacts', async () => {
  const { percent, setCurrency, currencySymbol } = await import('../client/src/lib/format.js')
  for (const [value, expected] of [
    [7099.0470000000005, '7099.05%'],
    [25.500000, '25.5%'],
    [40.000000, '40%'],
    [-12.345, '-12.35%'],
    [NaN, '0%'],
    [Infinity, '0%'],
    [-0.001, '0%'],
  ]) {
    assert.equal(percent(value), expected)
    assert.equal(formatPercent(value), expected)
    assert.equal(percentNumber(value), expected.slice(0, -1))
  }
  try {
    setCurrency('USD')
    assert.equal(currencySymbol(), '$')
    setCurrency('AED')
    assert.equal(currencySymbol(), 'AED')
    setCurrency('INR')
    assert.equal(currencySymbol(), '\u20b9')
  } finally {
    setCurrency('USD')
  }
})
