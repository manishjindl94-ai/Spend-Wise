import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/categories.js'

export const TRANSACTION_TYPES = ['all', 'expenses', 'income']
export const PAGE_SIZE = 10
const BATCH_SIZE = 50

export function availableTransactionYears(years, selectedYear) {
  const valid = (value) => /^\d{4}$/.test(String(value))
  const available = [...(Array.isArray(years) ? years : []), selectedYear].filter(valid).map(String)
  return [...new Set(available)].sort((a, b) => b.localeCompare(a))
}

// The compact endpoint is preferred. Older running servers may only expose the
// paginated lists, which must be read without any active table filters.
export async function loadTransactionYears(get) {
  try {
    const result = await get('/api/expenses/transaction-years')
    if (Array.isArray(result.years) && result.years.length) return availableTransactionYears(result.years)
  } catch { /* Fall back to the existing transaction lists. */ }
  const years = new Set()
  await Promise.all(['expenses', 'income'].map(async (type) => {
    let page = 1, received = 0
    while (true) {
      const result = await get('/api/' + type + '?page=' + page + '&pageSize=100')
      const rows = (type === 'expenses' ? result.expenses : result.incomes) || []
      for (const row of rows) {
        const match = typeof row.date === 'string' && /^(\d{4})-\d{2}-\d{2}/.exec(row.date)
        if (match) years.add(match[1])
      }
      received += rows.length
      if (!rows.length || received >= Number(result.total)) break
      page++
    }
  }))
  return availableTransactionYears([...years])
}

const calendarFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
export function transactionDateLabel(value) {
  const match = typeof value === 'string' && /^(\d{4}-\d{2}-\d{2})(?:$|T)/.exec(value)
  if (!match) return '—'
  const date = new Date(match[1] + 'T00:00:00Z')
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== match[1]) return '—'
  return calendarFormatter.format(date)
}

export function transactionType(value) {
  return TRANSACTION_TYPES.includes(value) ? value : 'all'
}

export function categoriesFor(type) {
  if (type === 'expenses') return EXPENSE_CATEGORIES
  if (type === 'income') return INCOME_CATEGORIES
  return [...new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES])]
}

export function monthRange(month) {
  if (/^\d{4}$/.test(month || '')) return { from: month + '-01-01', to: month + '-12-31' }
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month || '')) return {}
  const [year, number] = month.split('-').map(Number)
  const last = new Date(Date.UTC(year, number, 0)).getUTCDate()
  return { from: month + '-01', to: month + '-' + String(last).padStart(2, '0') }
}

export function compareTransactions(a, b) {
  if (a.date !== b.date) return a.date > b.date ? -1 : 1
  if (a.id !== b.id) return a.id > b.id ? -1 : 1
  return a.type.localeCompare(b.type)
}

// Fetch sorted batches from each existing API until the requested combined
// page is complete. Each stream's last row bounds its unseen records.
export async function loadTransactionPage({ type, category = 'All', search = '', month = '', page = 1 }, get, isCurrent = () => true) {
  const types = type === 'all' ? ['expenses', 'income'] : [type]
  const streams = types.filter((item) => category === 'All' || categoriesFor(item).includes(category))
    .map((item) => ({ type: item, page: 0, rows: [], total: 0, amount: 0, done: false }))
  async function fetchBatch(stream) {
    const params = new URLSearchParams({ page: String(stream.page + 1), pageSize: String(BATCH_SIZE) })
    if (category !== 'All') params.set('category', category)
    if (search.trim()) params.set('search', search.trim())
    for (const [key, value] of Object.entries(monthRange(month))) params.set(key, value)
    const result = await get('/api/' + stream.type + '?' + params)
    const rows = (stream.type === 'expenses' ? result.expenses : result.incomes) || []
    stream.rows.push(...rows.map((row) => ({ ...row, type: stream.type === 'expenses' ? 'expense' : 'income' })))
    stream.page++
    stream.total = Number(result.total) || 0
    stream.amount = Number(stream.type === 'expenses' ? result.totalSpent : result.totalAmount) || 0
    stream.done = stream.rows.length >= stream.total || rows.length === 0
  }
  await Promise.all(streams.map(fetchBatch))
  while (isCurrent()) {
    const total = streams.reduce((sum, stream) => sum + stream.total, 0)
    const actualPage = Math.max(1, Math.min(page, Math.ceil(total / PAGE_SIZE)))
    const end = actualPage * PAGE_SIZE
    const rows = streams.flatMap((stream) => stream.rows).sort(compareTransactions)
    const cutoff = rows[end - 1]
    const needed = streams.filter((stream) => !stream.done &&
      (!cutoff || compareTransactions(stream.rows[stream.rows.length - 1], cutoff) <= 0))
    if (!needed.length) {
      const net = streams.reduce((sum, stream) => sum + (stream.type === 'income' ? stream.amount : -stream.amount), 0)
      return { rows: rows.slice(end - PAGE_SIZE, end), total, page: actualPage, net }
    }
    await Promise.all(needed.map(fetchBatch))
  }
  return null
}
