import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Search, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import PageHeader from '../components/ui/PageHeader.jsx'
import Card from '../components/ui/Card.jsx'
import AmountInput from '../components/ui/AmountInput.jsx'
import SuccessToast from '../components/ui/SuccessToast.jsx'
import TransactionRow from '../components/dashboard/TransactionRow.jsx'
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/categories.js'
import { useAuth } from '../context/AuthContext.jsx'
import { apiGet, apiRequest } from '../lib/api.js'
import { money } from '../lib/format.js'
import { useDialogFocusTrap } from '../lib/useDialogFocusTrap.js'
import { availableTransactionYears, categoriesFor, loadTransactionPage, loadTransactionYears, PAGE_SIZE, transactionType } from '../lib/unifiedTransactions.js'

const INPUT = 'field-control mt-1.5'
const LABELS = { all: 'All', expenses: 'Expenses', income: 'Income' }
const TYPES = ['all', 'expenses', 'income']
const categories = (type) => type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
function todayString() {
  const date = new Date()
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0')
}
function emptyForm(type) {
  return { title: '', amount: '', category: categories(type)[0], date: todayString(), description: '' }
}
const endpoint = (type) => type === 'income' ? '/api/income' : '/api/expenses'
const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1)
const monthNames = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' })

export default function Transactions() {
  const { refreshUser } = useAuth()
  const [params, setParams] = useSearchParams()
  const type = transactionType(params.get('type'))
  const [selectedCategory, setCategory] = useState('All')
  const category = categoriesFor(type).includes(selectedCategory) ? selectedCategory : 'All'
  const [query, setQuery] = useState(() => (params.get('search') || '').slice(0, 100))
  const [month, setMonth] = useState('')
  const [transactionYears, setTransactionYears] = useState([])
  const [yearsError, setYearsError] = useState(false)
  const filterKey = JSON.stringify([type, category, query.trim(), month])
  const [pageState, setPageState] = useState({ key: '', value: 1 })
  const page = pageState.key === filterKey ? pageState.value : 1
  const setPage = (value) => setPageState({ key: filterKey, value })
  const [result, setResult] = useState({ rows: [], total: 0, net: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const dismissSuccess = useCallback(() => setSuccess(''), [])
  const [attempt, setAttempt] = useState(0)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(() => emptyForm('expense'))
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState('')
  const seq = useRef(0)
  const dialogRef = useDialogFocusTrap(Boolean(editing), () => { if (!saving) setEditing(null) })

  useEffect(() => {
    let current = true
    loadTransactionYears(apiGet).then((years) => {
      if (current) { setTransactionYears(years); setYearsError(false) }
    }).catch(() => { if (current) setYearsError(true) })
    return () => { current = false }
  }, [attempt])

  const load = useCallback(async () => {
    const id = ++seq.current
    setLoading(true)
    setError('')
    try {
      const data = await loadTransactionPage({ type, category, search: query, month, page }, apiGet, () => id === seq.current)
      if (!data || id !== seq.current) return
      setResult(data)
      if (data.page !== page) setPageState({ key: filterKey, value: data.page })
    } catch (err) {
      if (id !== seq.current) return
      if (err.status === 401) await refreshUser()
      else setError(err.message)
    } finally {
      if (id === seq.current) setLoading(false)
    }
  }, [type, category, query, month, page, filterKey, refreshUser])

  useEffect(() => {
    const sequence = seq
    const timer = window.setTimeout(load, 200)
    return () => { window.clearTimeout(timer); sequence.current++ }
  }, [load, attempt])

  function changeType(value) {
    const next = new URLSearchParams(params)
    if (value === 'all') next.delete('type')
    else next.set('type', value)
    setCategory('All')
    setParams(next)
  }
  function openNew(recordType) {
    setForm(emptyForm(recordType))
    setFormError('')
    setSuccess('')
    setEditing({ mode: 'new', type: recordType })
  }
  function openEdit(row) {
    setForm({ title: row.title, amount: String(row.amount), category: row.category, date: row.date, description: row.description || '' })
    setFormError('')
    setSuccess('')
    setEditing({ mode: 'edit', type: row.type, id: row.id, originalCategory: row.category })
  }
  function changeForm(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }
  function changeFormType(value) {
    setEditing((current) => ({ ...current, type: value }))
    setForm((current) => ({ ...current, category: categories(value)[0] }))
    setFormError('')
  }
  async function save(event) {
    event.preventDefault()
    setFormError('')
    const title = form.title.trim(), amount = Number(form.amount), description = form.description.trim()
    if (!title || title.length > 100) return setFormError('Enter a title of up to 100 characters.')
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1e9) return setFormError('Enter an amount greater than 0 and no more than 1,000,000,000.')
    if (!categories(editing.type).includes(form.category)) return setFormError('Choose a valid category.')
    const date = new Date(form.date + 'T00:00:00Z')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== form.date) return setFormError('Choose a valid date.')
    if (description.length > 500) return setFormError('Description must be 500 characters or fewer.')
    const isNew = editing.mode === 'new'
    const path = endpoint(editing.type) + (isNew ? '' : '/' + editing.id)
    setSaving(true)
    try {
      await apiRequest(path, { method: isNew ? 'POST' : 'PUT', body: { title, amount, category: form.category, date: form.date, description: description || null } })
      setSuccess((editing.type === 'income' ? 'Income' : 'Expense') + (isNew ? ' added.' : ' updated.'))
      setEditing(null)
      if (isNew) {
        setPageState({ key: '', value: 1 })
        setQuery('')
        setMonth('')
        setCategory('All')
        if (type !== 'all' && type !== (editing.type === 'income' ? 'income' : 'expenses')) {
          const next = new URLSearchParams(params)
          next.set('type', editing.type === 'income' ? 'income' : 'expenses')
          setParams(next)
        }
      }
      setAttempt((n) => n + 1)
    } catch (err) {
      if (err.status === 401) await refreshUser()
      else setFormError(err.message)
    } finally { setSaving(false) }
  }
  async function remove(row) {
    if (!window.confirm('Delete “' + row.title + '”? This cannot be undone.')) return
    setDeleting(row.type + ':' + row.id)
    setError('')
    setSuccess('')
    try {
      await apiRequest(endpoint(row.type) + '/' + row.id, { method: 'DELETE' })
      setSuccess((row.type === 'income' ? 'Income' : 'Expense') + ' deleted.')
      setAttempt((n) => n + 1)
    } catch (err) {
      if (err.status === 401) await refreshUser()
      else setError(err.message)
    } finally { setDeleting('') }
  }
  const pages = Math.max(1, Math.ceil(result.total / PAGE_SIZE))

  return <>
    <PageHeader title="Transactions" subtitle={result.total + ' records · Net ' + money(result.net)}
      action={<div className="flex flex-wrap gap-2">
        <button onClick={() => openNew('expense')} className="btn-primary"><Plus size={17}/> Add expense</button>
        <button onClick={() => openNew('income')} className="btn-secondary"><Plus size={17}/> Add income</button>
      </div>} />
    {error && <div role="alert" className="feedback-error mb-4 flex justify-between gap-3">{error}<button onClick={() => setAttempt((n) => n + 1)} className="underline">Retry</button></div>}
    <SuccessToast message={success} onDismiss={dismissSuccess}/>
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Transaction type">
        {TYPES.map((item) => <button key={item} onClick={() => changeType(item)} aria-pressed={type === item}
          className={'rounded-full px-4 py-2 text-sm font-semibold ' + (type === item ? 'bg-brand text-[var(--on-brand)]' : 'bg-surface2 text-muted hover:text-ink')}>{LABELS[item]}</button>)}
      </div>
      <div className="mb-4 grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <label className="relative block text-xs text-muted">Search <span className="relative mt-1 block"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"/>
          <input value={query} maxLength={100} onChange={(event) => setQuery(event.target.value)} placeholder="Search transactions" aria-label="Search transactions" className="field-control mt-0 pl-9"/>
          </span>
        </label>
        <label className="text-xs text-muted">Year <select value={month.slice(0, 4)} onChange={(event) => setMonth(event.target.value ? event.target.value + (month.length > 4 ? month.slice(4) : '') : '')} className="field-control mt-1">
          <option value="">All years</option>{availableTransactionYears(transactionYears, month.slice(0, 4)).map((year) => <option key={year} value={year}>{year}</option>)}
        </select></label>
        <label className="text-xs text-muted">Month <select value={month.slice(5)} disabled={!month} onChange={(event) => setMonth(month.slice(0, 4) + (event.target.value ? '-' + event.target.value : ''))} className="field-control mt-1 disabled:opacity-60">
          <option value="">All months</option>{MONTHS.map((number) => <option key={number} value={String(number).padStart(2, '0')}>{monthNames.format(new Date(Date.UTC(2000, number - 1, 1)))}</option>)}
        </select>
        </label>
        <label className="text-xs text-muted">Category <select value={category} onChange={(event) => setCategory(event.target.value)} className="field-control mt-1">
          {['All', ...categoriesFor(type)].map((item) => <option key={item}>{item}</option>)}
        </select></label>
      </div>
      {yearsError && <p role="status" className="mb-3 text-xs text-muted">Year options could not be loaded. <button onClick={() => setAttempt((n) => n + 1)} className="text-brand underline">Retry</button></p>}
      {loading ? <p className="grid min-h-48 place-items-center text-sm text-muted">Loading transactions…</p>
        : error ? <p className="py-12 text-center text-sm text-muted">Transactions could not be loaded.</p>
        : result.rows.length ? <>
          <div className="transaction-table"><div className="transaction-table-head px-3 pb-2 text-xs font-semibold text-muted" aria-hidden="true"><span>Description</span><span>Category</span><span>Date</span><span className="text-right">Amount</span><span>Actions</span></div>
          <ul className="transaction-list">{result.rows.map((row) => <TransactionRow key={row.type + ':' + row.id}
            tx={{ ...row, amount: row.type === 'income' ? Math.abs(row.amount) : -Math.abs(row.amount) }}
            onEdit={() => openEdit(row)} onDelete={() => remove(row)} busy={deleting === row.type + ':' + row.id}/>)}</ul></div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
            <p className="text-xs text-muted">Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, result.total)} of {result.total} transactions</p>
            <div className="flex items-center gap-2"><span className="text-xs text-muted">Page {page} of {pages}</span>
              <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn-secondary"><ChevronLeft size={16}/> Previous</button>
              <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="btn-secondary">Next <ChevronRight size={16}/></button>
            </div>
          </div>
        </> : <div className="py-12 text-center">
          <p className="font-semibold">{query || month || category !== 'All' ? 'No matching transactions' : 'No transactions yet'}</p>
          <p className="mt-1 text-sm text-muted">{query || month || category !== 'All' ? 'Try another search or filter.' : 'Add an expense or income to get started.'}</p>
          {!query && !month && category === 'All' && <button onClick={() => openNew(type === 'income' ? 'income' : 'expense')} className="btn-primary mt-4">Add {type === 'income' ? 'income' : 'expense'}</button>}
        </div>}
    </Card>
    {editing && <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/55 p-4 backdrop-blur-[2px]">
      <section ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="transaction-dialog-title" className="rise my-auto w-full max-w-xl rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow)] sm:p-7">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 id="transaction-dialog-title" className="font-display text-xl font-semibold">{editing.mode === 'new' ? 'Add' : 'Edit'} {editing.type}</h2>
          <button type="button" disabled={saving} onClick={() => setEditing(null)} aria-label="Close dialog" className="btn-quiet"><X size={18}/></button>
        </div>
        <form onSubmit={save} className="space-y-4">
          {formError && <p role="alert" className="feedback-error">{formError}</p>}
          {editing.mode === 'new' && <label className="block text-sm font-medium">Transaction type
            <select value={editing.type} onChange={(event) => changeFormType(event.target.value)} className={INPUT}>
              <option value="expense">Expense</option><option value="income">Income</option>
            </select>
          </label>}
          {editing.mode === 'edit' && !categories(editing.type).includes(editing.originalCategory) &&
            <p className="text-xs text-warn">This record has a legacy category. Saving requires choosing a supported category.</p>}
          <label className="block text-sm font-medium">Title<input name="title" required maxLength={100} value={form.title} onChange={changeForm} className={INPUT}/></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium">Amount<AmountInput name="amount" required min="0.01" max="1000000000" step="0.01" value={form.amount} onChange={changeForm} className={INPUT} placeholder="0.00"/></label>
            <label className="block text-sm font-medium">Category<select name="category" required value={form.category} onChange={changeForm} className={INPUT}>
              {!categories(editing.type).includes(form.category) && <option value={form.category}>{form.category}</option>}
              {categories(editing.type).map((item) => <option key={item}>{item}</option>)}
            </select></label>
          </div>
          <label className="block text-sm font-medium">Date<input name="date" type="date" required value={form.date} onChange={changeForm} className={INPUT}/></label>
          <label className="block text-sm font-medium">Description <span className="font-normal text-muted">(optional)</span><textarea name="description" rows={3} maxLength={500} value={form.description} onChange={changeForm} className={INPUT + ' resize-y'}/></label>
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button type="button" disabled={saving} onClick={() => setEditing(null)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : editing.mode === 'new' ? 'Add ' + editing.type : 'Save changes'}</button>
          </div>
        </form>
      </section>
    </div>}
  </>
}
