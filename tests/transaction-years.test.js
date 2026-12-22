const { test } = require('node:test')
const assert = require('node:assert/strict')

test('year options recover both transaction streams across pages without table filters', async () => {
  const { loadTransactionYears, availableTransactionYears } = await import('../client/src/lib/unifiedTransactions.js')
  const calls = []
  const get = async (path) => {
    calls.push(path)
    if (path.endsWith('/transaction-years')) throw new Error('Unavailable')
    const url = new URL(path, 'http://example.test')
    const page = Number(url.searchParams.get('page'))
    if (url.pathname.endsWith('/expenses')) return { expenses: [{ date: page === 1 ? '2026-01-01' : '2025-12-31' }], total: 2 }
    return { incomes: [{ date: '2027-01-01' }], total: 1 }
  }
  const years = await loadTransactionYears(get)
  assert.deepEqual(years, ['2027', '2026', '2025'])
  assert.deepEqual(availableTransactionYears(years, '2024'), ['2027', '2026', '2025', '2024'])
  assert.ok(calls.some(path => path.includes('page=2')))
  assert.ok(calls.every(path => !path.includes('from=') && !path.includes('to=')))
})

test('year and all-year filters apply to both streams and dates retain their calendar year', async () => {
  const { loadTransactionPage, transactionDateLabel, monthRange } = await import('../client/src/lib/unifiedTransactions.js')
  assert.deepEqual(monthRange(''), {})
  assert.deepEqual(monthRange('2025'), { from: '2025-01-01', to: '2025-12-31' })
  assert.deepEqual(monthRange('2024-02'), { from: '2024-02-01', to: '2024-02-29' })
  assert.equal(transactionDateLabel('2025-12-31'), 'Dec 31, 2025')
  assert.equal(transactionDateLabel('2027-01-01T00:00:00.000Z'), 'Jan 1, 2027')
  assert.equal(transactionDateLabel('2025-02-30'), '—')
  const calls = []
  const get = async (path) => { calls.push(path); return { expenses: [], incomes: [], total: 0 } }
  await loadTransactionPage({ type: 'all', month: '2025' }, get)
  assert.equal(calls.length, 2)
  assert.ok(calls.every(path => path.includes('from=2025-01-01') && path.includes('to=2025-12-31')))
  calls.length = 0
  await loadTransactionPage({ type: 'all', month: '' }, get)
  assert.ok(calls.every(path => !path.includes('from=') && !path.includes('to=')))
})
