const { test } = require('node:test')
const assert = require('node:assert/strict')

test('unified filters, search, month and pagination merge both streams', async () => {
  const { loadTransactionPage, transactionType, monthRange, compareTransactions } = await import('../client/src/lib/unifiedTransactions.js')
  const expenses = Array.from({ length: 115 }, (_, i) => ({
    id: String(i * 2).padStart(4, '0'), date: '2025-03-' + String(i % 28 + 1).padStart(2, '0'),
    title: 'Expense ' + i, category: 'Food', amount: 2,
  }))
  const incomes = Array.from({ length: 85 }, (_, i) => ({
    id: String(i * 2 + 1).padStart(4, '0'), date: '2025-03-' + String(i % 28 + 1).padStart(2, '0'),
    title: 'Income ' + i, category: 'Salary', amount: 5,
  }))
  const calls = []
  async function get(path) {
    calls.push(path)
    const url = new URL(path, 'http://example.test')
    const income = url.pathname === '/api/income'
    const params = url.searchParams
    const rows = (income ? incomes : expenses).filter(row =>
      (!params.get('category') || row.category === params.get('category')) &&
      (!params.get('search') || row.title.toLowerCase().includes(params.get('search').toLowerCase())) &&
      (!params.get('from') || row.date >= params.get('from')) &&
      (!params.get('to') || row.date <= params.get('to')))
      .map(row => ({ ...row, type: income ? 'income' : 'expense' })).sort(compareTransactions)
    const page = Number(params.get('page')), size = Number(params.get('pageSize'))
    const batch = rows.slice((page - 1) * size, page * size)
    const totalAmount = rows.reduce((sum, row) => sum + row.amount, 0)
    return income ? { incomes: batch, total: rows.length, totalAmount } : { expenses: batch, total: rows.length, totalSpent: totalAmount }
  }
  assert.equal(transactionType('bogus'), 'all')
  assert.deepEqual(monthRange('2024-02'), { from: '2024-02-01', to: '2024-02-29' })
  const all = [...expenses.map(row => ({ ...row, type: 'expense' })), ...incomes.map(row => ({ ...row, type: 'income' }))].sort(compareTransactions)
  for (const page of [1, 6, 11, 20, 999]) {
    const result = await loadTransactionPage({ type: 'all', page }, get)
    const expectedPage = Math.min(page, 20)
    assert.equal(result.page, expectedPage)
    assert.equal(result.total, 200)
    assert.equal(result.net, 195)
    assert.deepEqual(result.rows, all.slice((expectedPage - 1) * 10, expectedPage * 10))
  }
  assert.equal((await loadTransactionPage({ type: 'expenses', category: 'Food' }, get)).total, 115)
  assert.equal((await loadTransactionPage({ type: 'income', search: 'Income 84', month: '2025-03' }, get)).total, 1)
  assert.equal((await loadTransactionPage({ type: 'all', category: 'Salary' }, get)).total, 85)
  assert.deepEqual((await loadTransactionPage({ type: 'all', search: 'missing' }, get)).rows, [])
  assert.ok(calls.some(path => path.includes('page=2')))
})
