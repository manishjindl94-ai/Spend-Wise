// Realistic demo data. Dates are generated relative to today so the dashboard always looks current.
// In a later phase these exports get replaced by API calls (axios) to the backend.
import { EXPENSE_CATEGORIES } from './categories.js'

const now = new Date()
const Y = now.getFullYear()
const M = now.getMonth()
const today = now.getDate()
const daysIn = (monthOffset) => new Date(Y, M + monthOffset + 1, 0).getDate()
// Day N of this month (clamped to today so we never show future transactions) or of last month.
const at = (day, monthOffset = 0) =>
  new Date(Y, M + monthOffset, Math.min(day, monthOffset === 0 ? today : daysIn(monthOffset)), 12)

const raw = [
  // [title, category, amount (+income / -expense), day, monthOffset, method]
  ['Campus job paycheck', 'Income', 1450, 1, 0, 'Direct deposit'],
  ['Scholarship stipend', 'Income', 600, 5, 0, 'Bank transfer'],
  ['Freelance design gig', 'Income', 380, 9, 0, 'PayPal'],
  ['Dorm rent share', 'Other', -520, 1, 0, 'Bank transfer'],
  ['Phone plan', 'Other', -25, 6, 0, 'Card'],
  ['Weekly groceries', 'Food', -86.4, 3, 0, 'Card'],
  ['Campus cafe', 'Food', -38.2, 6, 0, 'Card'],
  ['Pizza night', 'Food', -31.5, 12, 0, 'Card'],
  ['Sushi lunch', 'Food', -42, 15, 0, 'Card'],
  ['Weekly groceries', 'Food', -79.9, 18, 0, 'Card'],
  ['Monthly bus pass', 'Transportation', -45, 2, 0, 'Card'],
  ['Ride home', 'Transportation', -17.6, 11, 0, 'Card'],
  ['Hoodie', 'Shopping', -64, 8, 0, 'Card'],
  ['Wireless headphones', 'Shopping', -89, 14, 0, 'Card'],
  ['Running sneakers', 'Shopping', -79, 20, 0, 'Card'],
  ['Course textbook', 'Education', -92, 4, 0, 'Card'],
  ['Online course', 'Education', -29, 10, 0, 'Card'],
  ['Streaming plan', 'Entertainment', -12.99, 5, 0, 'Card'],
  ['Concert ticket', 'Entertainment', -55, 16, 0, 'Card'],
  ['Game bundle', 'Entertainment', -19.99, 19, 0, 'Card'],
  ['Pharmacy', 'Healthcare', -23.4, 7, 0, 'Card'],
  // last month, for the Transactions page and trend comparison
  ['Campus job paycheck', 'Income', 1450, 1, -1, 'Direct deposit'],
  ['Scholarship stipend', 'Income', 600, 5, -1, 'Bank transfer'],
  ['Dorm rent share', 'Other', -520, 1, -1, 'Bank transfer'],
  ['Weekly groceries', 'Food', -92.1, 9, -1, 'Card'],
  ['Study group dinner', 'Food', -36, 21, -1, 'Card'],
  ['Monthly bus pass', 'Transportation', -45, 2, -1, 'Card'],
  ['Winter jacket', 'Shopping', -120, 13, -1, 'Card'],
  ['Weekly groceries', 'Food', -88, 2, -1, 'Card'],
  ['Campus cafe', 'Food', -41, 16, -1, 'Card'],
  ['Weekly groceries', 'Food', -84, 24, -1, 'Card'],
  ['Ride home', 'Transportation', -22, 18, -1, 'Card'],
  ['Course textbook', 'Education', -64, 4, -1, 'Card'],
  ['Online course', 'Education', -29, 6, -1, 'Card'],
  ['Streaming plan', 'Entertainment', -12.99, 5, -1, 'Card'],
  ['Movie night', 'Entertainment', -24, 23, -1, 'Card'],
  ['Pharmacy', 'Healthcare', -31.5, 12, -1, 'Card'],
  ['Phone plan', 'Other', -25, 6, -1, 'Card'],
  ['Headphone case', 'Shopping', -35, 19, -1, 'Card'],
]

export const transactions = raw
  .map(([title, category, amount, day, off, method], i) => ({ id: i + 1, title, category, amount, method, date: at(day, off) }))
  .sort((a, b) => b.date - a.date || b.id - a.id)

const sameMonth = (d, offset) => {
  const ref = new Date(Y, M + offset, 1)
  return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth()
}
const sum = (list) => list.reduce((a, t) => a + Math.abs(t.amount), 0)

export const monthTotals = (offset = 0) => {
  const list = transactions.filter((t) => sameMonth(t.date, offset))
  const income = sum(list.filter((t) => t.amount > 0))
  const expenses = sum(list.filter((t) => t.amount < 0))
  return { income, expenses, savings: income - expenses }
}

export const OPENING_BALANCE = 3180.5
export const totalBalance = OPENING_BALANCE + monthTotals(0).savings + monthTotals(-1).savings

// 12 months of cash flow ending with the current month (the last two points come from the transactions above).
const PAST = [
  [1980, 1290], [2050, 1215], [1950, 1340], [2100, 1260], [2050, 1395],
  [2320, 1410], [2080, 1330], [2050, 1270], [2130, 1385], [2050, 1295],
]
export const cashflow = (() => {
  const points = PAST.map(([income, expenses]) => ({ income, expenses }))
  const prev = monthTotals(-1)
  const cur = monthTotals(0)
  points.push({ income: Math.round(prev.income), expenses: Math.round(prev.expenses) })
  points.push({ income: Math.round(cur.income), expenses: Math.round(cur.expenses) })
  return points.map((p, i) => {
    const d = new Date(Y, M - (points.length - 1 - i), 1)
    return { ...p, label: d.toLocaleDateString('en-US', { month: 'short' }), net: p.income - p.expenses }
  })
})()

export const categorySpending = (offset = 0) =>
  EXPENSE_CATEGORIES.map((name) => ({
    name,
    value: Math.round(sum(transactions.filter((t) => t.category === name && t.amount < 0 && sameMonth(t.date, offset))) * 100) / 100,
  }))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value)

const LIMITS = { Food: 320, Transportation: 120, Shopping: 200, Education: 250, Entertainment: 100, Healthcare: 80, Other: 600 }
export const budgets = EXPENSE_CATEGORIES.map((category) => {
  const spent = categorySpending().find((c) => c.name === category)?.value ?? 0
  const limit = LIMITS[category]
  const pct = (spent / limit) * 100
  return { category, limit, spent, pct, status: pct > 100 ? 'over' : pct >= 80 ? 'warn' : 'ok' }
})

export const goals = [
  { id: 1, name: 'Emergency fund', target: 2000, saved: 1250, due: 'Dec 2026', icon: 'shield' },
  { id: 2, name: 'Laptop upgrade', target: 1200, saved: 480, due: 'Mar 2027', icon: 'laptop' },
  { id: 3, name: 'Spring break trip', target: 900, saved: 610, due: 'Mar 2027', icon: 'plane' },
  { id: 4, name: 'Internship housing deposit', target: 500, saved: 500, due: 'Done', icon: 'landmark' },
]

export const profile = { name: 'Alex Morgan', email: 'demo@spendwise.com', initials: 'AM', plan: 'Student' }
