import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Search, X } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader.jsx'
import Card from '../components/ui/Card.jsx'
import AmountInput from '../components/ui/AmountInput.jsx'
import TransactionRow from '../components/dashboard/TransactionRow.jsx'
import { EXPENSE_CATEGORIES, normalizeExpenseCategory } from '../data/categories.js'
import { useAuth } from '../context/AuthContext.jsx'
import { apiGet, apiRequest } from '../lib/api.js'
import { money } from '../lib/format.js'
import { useDialogFocusTrap } from '../lib/useDialogFocusTrap.js'

const PAGE_SIZE = 10
const FILTERS = ['All', ...EXPENSE_CATEGORIES]
const INPUT = 'field-control mt-1.5'

function todayString() {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
}

function emptyForm() {
  return { title: '', amount: '', category: 'Food', date: todayString(), description: '' }
}

export default function Transactions() {
  const { refreshUser } = useAuth()
  const [transactions, setTransactions] = useState([])
  const [category, setCategory] = useState('All')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [page, setPage] = useState(1)
  const [pageInfo, setPageInfo] = useState({ pageSize: PAGE_SIZE, total: 0, totalSpent: 0 })
  const requestSeqRef = useRef(0)
  const dialogRef = useDialogFocusTrap(Boolean(editing), () => { if (!saving) setEditing(null) })

  const fetchExpenses = useCallback(async (quiet = false, requestedPage = page) => {
    const requestId = ++requestSeqRef.current
    if (!quiet) setLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(requestedPage),
        pageSize: String(PAGE_SIZE),
        category,
        search: query.trim(),
      })
      let result = await apiGet(`/api/expenses?${params}`)
      if (requestId !== requestSeqRef.current) return false
      let total = Number.isFinite(Number(result.total)) ? Number(result.total) : 0
      const pageSize = Number.isFinite(Number(result.pageSize)) && Number(result.pageSize) > 0 ? Number(result.pageSize) : PAGE_SIZE
      const totalPages = Math.max(1, Math.ceil(total / pageSize))
      if (requestedPage > totalPages && total > 0) {
        setPage(totalPages)
        const clampedParams = new URLSearchParams({
          page: String(totalPages),
          pageSize: String(PAGE_SIZE),
          category,
          search: query.trim(),
        })
        result = await apiGet(`/api/expenses?${clampedParams}`)
        if (requestId !== requestSeqRef.current) return false
        total = Number.isFinite(Number(result.total)) ? Number(result.total) : 0
      }
      setTransactions(Array.isArray(result.expenses) ? result.expenses : [])
      setPageInfo({ pageSize, total, totalSpent: Number.isFinite(Number(result.totalSpent)) ? Number(result.totalSpent) : 0 })
      setLoadError('')
      return true
    } catch (error) {
      if (requestId !== requestSeqRef.current) return false
      if (error.status === 401) {
        const user = await refreshUser()
        if (user) {
          if (!quiet) setTransactions([])
          setLoadError(error.message)
        }
      } else {
        if (!quiet) setTransactions([])
        setLoadError(quiet ? `Your change was saved, but the list could not be refreshed. ${error.message}` : error.message)
      }
      return false
    } finally {
      if (requestId === requestSeqRef.current && !quiet) setLoading(false)
    }
  }, [refreshUser, page, category, query])

  useEffect(() => {
    const timer = window.setTimeout(() => fetchExpenses(), 250)
    return () => window.clearTimeout(timer)
  }, [attempt, fetchExpenses])

  const rows = transactions

  function openNewExpense() {
    setEditing(null)
    setForm(emptyForm())
    setFormError('')
    setEditing({ mode: 'new' })
  }

  function openEditExpense(transaction) {
    setForm({
      title: transaction.title,
      amount: String(transaction.amount),
      category: normalizeExpenseCategory(transaction.category),
      date: transaction.date,
      description: transaction.description || '',
    })
    setFormError('')
    setEditing(transaction)
  }

  function updateForm(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function saveExpense(event) {
    event.preventDefault()
    setFormError('')
    const title = form.title.trim()
    const amount = Number(form.amount)
    const description = form.description.trim()
    if (!title || title.length > 100) return setFormError('Enter a title of up to 100 characters.')
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1e9) return setFormError('Enter an amount greater than 0 and no more than 1,000,000,000.')
    if (!EXPENSE_CATEGORIES.includes(form.category)) return setFormError('Choose a valid expense category.')
    const parsedDate = new Date(`${form.date}T00:00:00Z`)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== form.date) return setFormError('Choose a valid date.')
    if (description.length > 500) return setFormError('Description must be 500 characters or fewer.')

    const payload = { title, amount, category: form.category, date: form.date, description: description || null }
    const isNew = editing.mode === 'new'
    setSaving(true)
    try {
      await apiRequest(isNew ? '/api/expenses' : `/api/expenses/${editing.id}`, {
        method: isNew ? 'POST' : 'PUT',
        body: payload,
      })
      setEditing(null)
      const destinationPage = isNew ? 1 : page
      if (destinationPage !== page) setPage(destinationPage)
      await fetchExpenses(true, destinationPage)
    } catch (error) {
      if (error.status === 401) await refreshUser()
      else setFormError(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function deleteExpense(transaction) {
    if (!window.confirm(`Delete “${transaction.title}”? This cannot be undone.`)) return
    setDeletingId(transaction.id)
    setLoadError('')
    try {
      await apiRequest(`/api/expenses/${transaction.id}`, { method: 'DELETE' })
      const destinationPage = transactions.length === 1 && page > 1 ? page - 1 : page
      if (destinationPage !== page) setPage(destinationPage)
      await fetchExpenses(true, destinationPage)
    } catch (error) {
      if (error.status === 401) await refreshUser()
      else setLoadError(error.message)
    } finally {
      setDeletingId(null)
    }
  }

  const retry = () => {
    setLoading(true)
    setLoadError('')
    setAttempt((value) => value + 1)
  }

  return (
    <>
      <PageHeader
        title="Transactions"
        subtitle={`${pageInfo.total} ${pageInfo.total === 1 ? 'expense' : 'expenses'} · ${money(pageInfo.totalSpent)} total`}
        action={<button onClick={openNewExpense} className="inline-flex items-center gap-2 btn-primary"><Plus size={17} /> Add expense</button>}
      />
      {loadError && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-expense/25 bg-expense/10 px-4 py-3 text-sm text-expense"><span>{loadError}</span>{!loading && <button onClick={retry} className="font-semibold underline underline-offset-2">Try again</button>}</div>}
      <Card className="p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative sm:w-72">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder="Search expenses" aria-label="Search expenses" className="w-full rounded-xl border border-line bg-surface2 py-2.5 pl-9 pr-3 text-sm outline-none placeholder:text-muted focus:border-brand" />
          </label>
          <div className="scroll-thin -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter by category">
            {FILTERS.map((filter) => (
              <button key={filter} onClick={() => { setCategory(filter); setPage(1) }} aria-pressed={category === filter} className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${category === filter ? 'bg-brand text-[var(--on-brand)]' : 'bg-surface2 text-muted hover:text-ink'}`}>
                {filter}
              </button>
            ))}
          </div>
        </div>
        {loading ? <div className="grid min-h-56 place-items-center text-sm text-muted"><span className="flex items-center gap-3"><span className="size-5 animate-spin rounded-full border-2 border-brand/25 border-t-brand" />Loading expenses…</span></div>
          : loadError && transactions.length === 0 ? <p className="py-12 text-center text-sm text-muted">Expenses could not be loaded. Use the retry option above to try again.</p>
          : rows.length ? <><ul className="transaction-list">{rows.map((transaction) => <TransactionRow key={transaction.id} tx={{ ...transaction, amount: -Math.abs(transaction.amount) }} onEdit={() => openEditExpense(transaction)} onDelete={() => deleteExpense(transaction)} busy={deletingId === transaction.id || saving} />)}</ul><div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3"><p className="text-xs text-muted">Showing {(page - 1) * pageInfo.pageSize + 1}–{Math.min(page * pageInfo.pageSize, pageInfo.total)} of {pageInfo.total} {pageInfo.total === 1 ? 'transaction' : 'transactions'}</p><div className="flex items-center gap-2"><span className="text-xs text-muted">Page {page} of {Math.max(1, Math.ceil(pageInfo.total / pageInfo.pageSize))}</span><button disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))} className="btn-secondary" aria-label="Previous page"><ChevronLeft size={16}/>Previous</button><button disabled={page >= Math.ceil(pageInfo.total / pageInfo.pageSize) || loading} onClick={() => setPage((value) => value + 1)} className="btn-secondary" aria-label="Next page">Next<ChevronRight size={16}/></button></div></div></>
            : pageInfo.total === 0 && category === 'All' && !query.trim() ? <div className="py-12 text-center"><p className="font-semibold">No expenses yet</p><p className="mt-1 text-sm text-muted">Add an expense to start tracking your spending.</p><button onClick={openNewExpense} className="mt-4 btn-primary">Add your first expense</button></div>
              : <p className="py-12 text-center text-sm text-muted">No expenses match. Try another category or search term.</p>}
      </Card>

      {editing && <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/55 p-4 backdrop-blur-[2px]" role="presentation">
        <section ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="expense-dialog-title" className="rise my-auto w-full max-w-xl rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow)] sm:p-7">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div><h2 id="expense-dialog-title" className="font-display text-xl font-semibold">{editing.mode === 'new' ? 'Add expense' : 'Edit expense'}</h2><p className="mt-1 text-sm text-muted">Enter the details for this expense.</p></div>
            <button type="button" onClick={() => setEditing(null)} disabled={saving} aria-label="Close dialog" className="grid size-9 place-items-center rounded-lg text-muted transition hover:bg-surface2 hover:text-ink disabled:opacity-50"><X size={18} /></button>
          </div>
          <form onSubmit={saveExpense} className="space-y-4">
            {formError && <p role="alert" className="rounded-xl border border-expense/25 bg-expense/10 px-4 py-3 text-sm text-expense">{formError}</p>}
            {editing.mode !== 'new' && !EXPENSE_CATEGORIES.includes(editing.category) && <p className="rounded-xl border border-warn/30 bg-warn/10 px-4 py-2.5 text-xs text-warn">This historical record has legacy category “{editing.category || 'None'}”. Saving changes will update it to “{form.category}”.</p>}
            <label className="block text-sm font-medium">Title
              <input autoFocus name="title" required maxLength={100} value={form.title} onChange={updateForm} className={INPUT} placeholder="e.g. Groceries" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium">Amount
                <AmountInput name="amount" required min="0.01" max="1000000000" step="0.01" value={form.amount} onChange={updateForm} className={INPUT} placeholder="0.00" />
              </label>
              <label className="block text-sm font-medium">Category
                <select name="category" required value={form.category} onChange={updateForm} className={INPUT}>{EXPENSE_CATEGORIES.map((value) => <option key={value} value={value}>{value}</option>)}</select>
              </label>
            </div>
            <label className="block text-sm font-medium">Date
              <input name="date" type="date" required value={form.date} onChange={updateForm} className={INPUT} />
            </label>
            <label className="block text-sm font-medium">Description <span className="font-normal text-muted">(optional)</span>
              <textarea name="description" rows={3} maxLength={500} value={form.description} onChange={updateForm} className={`${INPUT} resize-y`} placeholder="Add a note" />
            </label>
            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setEditing(null)} disabled={saving} className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-muted transition hover:bg-surface2 disabled:opacity-50">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary disabled:cursor-wait disabled:opacity-60">{saving ? 'Saving…' : editing.mode === 'new' ? 'Add expense' : 'Save changes'}</button>
            </div>
          </form>
        </section>
      </div>}
    </>
  )
}
