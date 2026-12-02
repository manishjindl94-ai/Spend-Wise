import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, Search, X } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader.jsx'
import Card, { CardHeader } from '../components/ui/Card.jsx'
import AmountInput from '../components/ui/AmountInput.jsx'
import TransactionRow from '../components/dashboard/TransactionRow.jsx'
import { INCOME_CATEGORIES } from '../data/categories.js'
import { useAuth } from '../context/AuthContext.jsx'
import { apiGet, apiRequest } from '../lib/api.js'
import { money } from '../lib/format.js'

const FILTERS = ['All', ...INCOME_CATEGORIES]
const INPUT = 'field-control mt-1.5'
const todayString = () => { const date=new Date(); return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}` }
const currentPeriod = () => new Date().toISOString().slice(0, 7)
const periodBounds = (period) => {
  const [year, month] = period.split('-').map(Number)
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return { year, month, from: `${period}-01`, to: `${period}-${String(last).padStart(2, '0')}` }
}
function emptyForm() { return { title: '', amount: '', category: 'Salary', date: todayString(), description: '' } }

export default function Income() {
  const { refreshUser } = useAuth()
  const [records, setRecords] = useState([])
  const [period, setPeriod] = useState(currentPeriod)
  const [category, setCategory] = useState('All')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState('')
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true)
    const bounds = periodBounds(period)
    try {
      const result = await apiGet(`/api/income?month=${bounds.month}&year=${bounds.year}`)
      setRecords(result.incomes)
      setError('')
    } catch (err) {
      if (err.status === 401) await refreshUser()
      setError(err.message)
    } finally { if (!quiet) setLoading(false) }
  }, [period, refreshUser])

  useEffect(() => { const timer = window.setTimeout(load, 0); return () => window.clearTimeout(timer) }, [load, attempt])
  useEffect(() => {
    if (!editing) return undefined
    const close = (event) => { if (event.key === 'Escape' && !saving) setEditing(null) }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [editing, saving])

  const filtered = useMemo(() => records.filter((item) =>
    (category === 'All' || item.category === category) && item.title.toLowerCase().includes(query.trim().toLowerCase())), [records, category, query])
  const total = records.reduce((sum, item) => sum + Number(item.amount), 0)
  const breakdown = records.reduce((acc, item) => acc.set(item.category, (acc.get(item.category) || 0) + Number(item.amount)), new Map())
  const bounds = periodBounds(period)
  const monthLabel = new Date(bounds.year, bounds.month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  function openNew() { setForm(emptyForm()); setFormError(''); setEditing({ mode: 'new' }) }
  function openEdit(record) { setForm({ title: record.title, amount: String(record.amount), category: record.category, date: record.date, description: record.description || '' }); setFormError(''); setEditing(record) }
  function changeForm(event) { const { name, value } = event.target; setForm((old) => ({ ...old, [name]: value })) }

  async function save(event) {
    event.preventDefault(); setFormError('')
    const title = form.title.trim(); const amount = Number(form.amount); const description = form.description.trim()
    if (!title || title.length > 100) return setFormError('Enter a title of up to 100 characters.')
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1e9) return setFormError('Enter an amount greater than 0 and no more than 1,000,000,000.')
    if (!INCOME_CATEGORIES.includes(form.category)) return setFormError('Choose a valid income category.')
    const date = new Date(`${form.date}T00:00:00Z`)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== form.date) return setFormError('Choose a valid date.')
    if (description.length > 500) return setFormError('Description must be 500 characters or fewer.')
    const isNew = editing.mode === 'new'; setSaving(true)
    try {
      await apiRequest(isNew ? '/api/income' : `/api/income/${editing.id}`, { method: isNew ? 'POST' : 'PUT', body: { title, amount, category: form.category, date: form.date, description: description || null } })
      setEditing(null); setSuccess(isNew ? 'Income added.' : 'Income updated.'); await load(true)
    } catch (err) { if (err.status === 401) await refreshUser(); else setFormError(err.message) }
    finally { setSaving(false) }
  }
  async function remove(record) {
    if (!window.confirm(`Delete “${record.title}”? This cannot be undone.`)) return
    setBusyId(record.id); setError('')
    try { await apiRequest(`/api/income/${record.id}`, { method: 'DELETE' }); setSuccess('Income deleted.'); await load(true) }
    catch (err) { if (err.status === 401) await refreshUser(); else setError(err.message) }
    finally { setBusyId(null) }
  }
  function retry() { setLoading(true); setError(''); setAttempt((n) => n + 1) }

  return <>
    <PageHeader title="Income" subtitle={`${monthLabel} · ${money(total)} recorded`} action={<button onClick={openNew} className="btn-primary"><Plus size={17} /> Add income</button>} />
    {error && <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-expense/25 bg-expense/10 px-4 py-3 text-sm text-expense"><span>{error}</span><button onClick={retry} className="font-semibold underline">Retry</button></div>}
    {success && <p role="status" className="mb-4 rounded-xl border border-income/25 bg-income/10 px-4 py-3 text-sm text-income">{success}</p>}
    <div className="mb-6 grid gap-4 lg:grid-cols-3">
      <Card variant="teal" className="p-5"><p className="text-sm text-muted">Income this month</p><p className="mt-2 font-display text-3xl font-semibold text-income">{money(total)}</p><p className="mt-1 text-xs text-muted">{records.length} {records.length === 1 ? 'record' : 'records'} in {monthLabel}</p></Card>
      <Card variant="teal" className="p-5 lg:col-span-2"><CardHeader title="Income by category" subtitle="This month" />
        {breakdown.size ? <ul className="grid gap-3 sm:grid-cols-2">{[...breakdown].sort((a,b)=>b[1]-a[1]).map(([name,value]) => <li key={name} className="flex items-center justify-between gap-3 rounded-lg bg-surface2 px-3 py-2.5 text-sm"><span>{name}</span><b className="tabular-nums text-income">{money(value)}</b></li>)}</ul> : <p className="py-4 text-sm text-muted">Category totals appear when you add income for this month.</p>}
      </Card>
    </div>
    <Card className="p-5"><CardHeader title="Income records" subtitle="Search and filter your income" />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative lg:w-64"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={query} onChange={(e)=>setQuery(e.target.value)} aria-label="Search income" placeholder="Search income" className="field-control mt-0 pl-9" /></label>
        <label className="text-xs text-muted">Month <input type="month" value={period} onChange={(e)=>setPeriod(e.target.value || currentPeriod())} className="field-control mt-1 px-3 py-2" /></label>
        <div className="scroll-thin flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter income by category">{FILTERS.map((item)=><button key={item} onClick={()=>setCategory(item)} aria-pressed={category===item} className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${category===item?'bg-brand text-[var(--on-brand)]':'bg-surface2 text-muted hover:text-ink'}`}>{item}</button>)}</div>
      </div>
      {loading ? <p className="grid min-h-48 place-items-center text-sm text-muted">Loading income…</p> : error && records.length===0 ? <p className="py-12 text-center text-sm text-muted">Income records could not be loaded. Use Retry above to try again.</p> : filtered.length ? <ul className="transaction-list">{filtered.map((item)=><TransactionRow key={item.id} tx={{...item,amount:Math.abs(item.amount)}} onEdit={()=>openEdit(item)} onDelete={()=>remove(item)} busy={busyId===item.id||saving} />)}</ul> : <div className="py-12 text-center"><p className="font-semibold">{records.length ? 'No matching income' : 'No income recorded'}</p><p className="mt-1 text-sm text-muted">{records.length ? 'Try another search or category.' : `Add income to start tracking ${monthLabel}.`}</p></div>}
    </Card>
    {editing && <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/55 p-4 backdrop-blur-[2px]"><section role="dialog" aria-modal="true" aria-labelledby="income-dialog-title" className="rise my-auto w-full max-w-xl rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow)] sm:p-7">
      <div className="mb-5 flex items-start justify-between"><div><h2 id="income-dialog-title" className="font-display text-xl font-semibold">{editing.mode==='new'?'Add income':'Edit income'}</h2><p className="mt-1 text-sm text-muted">Record money received.</p></div><button type="button" onClick={()=>setEditing(null)} aria-label="Close dialog" className="btn-quiet"><X size={18}/></button></div>
      <form onSubmit={save} className="space-y-4">{formError&&<p role="alert" className="feedback-error">{formError}</p>}
        <label className="block text-sm font-medium">Title<input name="title" required maxLength={100} value={form.title} onChange={changeForm} className={INPUT} placeholder="e.g. Monthly salary" /></label>
        <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">Amount<AmountInput name="amount" min="0.01" max="1000000000" step="0.01" required value={form.amount} onChange={changeForm} className={INPUT} placeholder="0.00" /></label><label className="block text-sm font-medium">Category<select name="category" value={form.category} onChange={changeForm} className={INPUT}>{INCOME_CATEGORIES.map((item)=><option key={item}>{item}</option>)}</select></label></div>
        <label className="block text-sm font-medium">Date<input name="date" type="date" required value={form.date} onChange={changeForm} className={INPUT} /></label>
        <label className="block text-sm font-medium">Description <span className="text-muted">(optional)</span><textarea name="description" rows={3} maxLength={500} value={form.description} onChange={changeForm} className={`${INPUT} resize-y`} /></label>
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end"><button type="button" onClick={()=>setEditing(null)} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving?'Saving…':editing.mode==='new'?'Add income':'Save changes'}</button></div>
      </form>
    </section></div>}
  </>
}
