import { useCallback, useEffect, useState } from 'react'
import { CalendarClock, CirclePause, CirclePlay, Pencil, Plus, Repeat2, Trash2, X } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader.jsx'
import Card from '../components/ui/Card.jsx'
import AmountInput from '../components/ui/AmountInput.jsx'
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/categories.js'
import { useAuth } from '../context/AuthContext.jsx'
import { apiGet, apiRequest } from '../lib/api.js'
import { money } from '../lib/format.js'
import { recurringSummary, scheduleTitle } from '../lib/recurringSummary.js'

const INPUT = 'field-control mt-1.5'
const FREQUENCIES = ['daily', 'weekly', 'monthly', 'yearly']
const today = () => { const date=new Date(); return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}` }
function emptyForm() { return { type: 'expense', title: '', amount: '', category: 'Food', description: '', frequency: 'monthly', start_date: today(), end_date: '' } }
function dateLabel(value) { return new Date(`${value}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) }

export default function Recurring() {
  const { refreshUser } = useAuth()
  const [schedules, setSchedules] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try { const result = await apiGet('/api/recurring'); setSchedules(result.schedules); setError('') }
    catch (err) { if (err.status === 401) await refreshUser(); setError(err.message) }
    finally { setLoading(false) }
  }, [refreshUser])
  useEffect(() => { const timer = window.setTimeout(load, 0); return () => window.clearTimeout(timer) }, [attempt, load])
  useEffect(() => {
    if (!editing) return undefined
    const close = (event) => { if (event.key === 'Escape' && !saving) setEditing(null) }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [editing, saving])

  function openNew() { setForm(emptyForm()); setEditing({ mode: 'new' }); setFormError('') }
  function openEdit(item) { setForm({ type:item.type, title:item.title, amount:String(item.amount), category:item.category, description:item.description||'', frequency:item.frequency, start_date:item.start_date, end_date:item.end_date||'' }); setEditing(item); setFormError('') }
  function changeForm(event) {
    const { name, value } = event.target
    setForm((old) => {
      const next = { ...old, [name]: value }
      if (name === 'type') next.category = value === 'income' ? 'Salary' : 'Food'
      return next
    })
  }
  async function save(event) {
    event.preventDefault(); setFormError('')
    const title=form.title.trim(), amount=Number(form.amount), description=form.description.trim()
    if (!title || title.length>100) return setFormError('Enter a title of up to 100 characters.')
    if (!Number.isFinite(amount)||amount<=0||amount>1e9) return setFormError('Enter an amount greater than 0 and no more than 1,000,000,000.')
    const categories=form.type==='income'?INCOME_CATEGORIES:EXPENSE_CATEGORIES
    if (!categories.includes(form.category)) return setFormError('Choose a valid category for this transaction type.')
    if (!FREQUENCIES.includes(form.frequency)) return setFormError('Choose a valid frequency.')
    const validDate=(value)=>{const date=new Date(`${value}T00:00:00Z`);return /^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===value}
    if (!validDate(form.start_date)) return setFormError('Choose a valid start date.')
    if (form.end_date && (!validDate(form.end_date)||form.end_date<form.start_date)) return setFormError('End date must be valid and on or after the start date.')
    if (description.length>500) return setFormError('Description must be 500 characters or fewer.')
    const isNew=editing.mode==='new'; setSaving(true)
    try {
      await apiRequest(isNew?'/api/recurring':`/api/recurring/${editing.id}`,{method:isNew?'POST':'PUT',body:{type:form.type,title,amount,category:form.category,description:description||null,frequency:form.frequency,start_date:form.start_date,end_date:form.end_date||null}})
      setEditing(null); setSuccess(isNew?'Recurring schedule created.':'Recurring schedule updated.'); await load()
    } catch(err) { if(err.status===401) await refreshUser(); else setFormError(err.message) }
    finally { setSaving(false) }
  }
  async function changeStatus(item, status) {
    setBusyId(item.id); setError('')
    try { await apiRequest(`/api/recurring/${item.id}/status`,{method:'PATCH',body:{status}}); setSuccess(status==='paused'?'Schedule paused.':'Schedule resumed.'); await load() }
    catch(err) { if(err.status===401) await refreshUser(); else setError(err.message) }
    finally { setBusyId(null) }
  }
  async function remove(item) {
    if(!window.confirm(`Delete the recurring schedule “${item.title}”? Existing generated transactions will remain.`)) return
    setBusyId(item.id); setError('')
    try { await apiRequest(`/api/recurring/${item.id}`,{method:'DELETE'}); setSuccess('Schedule deleted.'); await load() }
    catch(err) { if(err.status===401) await refreshUser(); else setError(err.message) }
    finally { setBusyId(null) }
  }

  const statusStyle={active:'text-income bg-income/12',paused:'text-warn bg-warn/15',completed:'text-muted bg-surface2'}
  const categories=form.type==='income'?INCOME_CATEGORIES:EXPENSE_CATEGORIES
  const {active, outflow, unknownExpenses}=recurringSummary(schedules)
  return <>
    <PageHeader title="Recurring transactions" subtitle={`${active} active schedule${active===1?'':'s'} · due transactions are added automatically`} action={<button onClick={openNew} className="btn-primary"><Plus size={17}/> Add schedule</button>} />
    {error&&<div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-expense/25 bg-expense/10 px-4 py-3 text-sm text-expense"><span>{error}</span><button onClick={()=>setAttempt((n)=>n+1)} className="font-semibold underline">Retry</button></div>}
    {success&&<p role="status" className="mb-4 rounded-xl border border-income/25 bg-income/10 px-4 py-3 text-sm text-income">{success}</p>}
    {!loading&&!error&&<Card variant="purple" className="mb-5 grid gap-3 p-4 sm:grid-cols-2">
      <div><p className="text-xs text-muted">Active schedules</p><p className="mt-1 font-display text-xl font-semibold">{active}</p></div>
      <div><p className="text-xs text-muted">Estimated monthly outflow</p><p className="mt-1 font-display text-xl font-semibold text-expense">{money(outflow)}</p>
        <p className="mt-1 text-xs text-muted">Average run rate for active expenses.{unknownExpenses ? ` ${unknownExpenses} schedule(s) could not be estimated.` : ''}</p></div>
      <p className="text-xs text-muted sm:col-span-2">Pausing stops generation. Resuming processes missed due dates.</p>
    </Card>}
    {loading?<p className="grid min-h-48 place-items-center text-sm text-muted">Loading schedules…</p>:error&&schedules.length===0?<Card className="py-10 text-center"><p className="font-semibold">Schedules could not be loaded</p><button onClick={()=>setAttempt((n)=>n+1)} className="btn-primary mt-4">Retry</button></Card>:schedules.length?<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{schedules.map((item)=><Card key={item.id} variant={item.type==='income'?'teal':'glass'} className="p-5">
      <div className="flex items-start gap-3"><span className={`grid size-10 shrink-0 place-items-center rounded-xl ${item.type==='income'?'bg-income/12 text-income':'bg-brand/12 text-brand'}`}><Repeat2 size={19}/></span><div className="min-w-0 flex-1"><h2 className="truncate font-display font-semibold">{scheduleTitle(item.title)}</h2><p className="mt-0.5 text-xs capitalize text-muted">{item.type} · {item.category}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusStyle[item.status]}`}>{item.status}</span></div>
      <p className={`mt-5 font-display text-2xl font-semibold tabular-nums ${item.type==='income'?'text-income':''}`}>{money(item.amount)} <span className="font-sans text-sm font-medium capitalize text-muted">/ {item.frequency}</span></p>
      <div className="mt-4 space-y-2 border-t border-line pt-4 text-sm"><p className="flex items-center gap-2 text-muted"><CalendarClock size={15}/>Next due <b className="ml-auto text-ink">{item.status==='completed'?'Complete':dateLabel(item.next_due_date)}</b></p><p className="text-xs text-muted">Started {dateLabel(item.start_date)}{item.end_date?` · Ends ${dateLabel(item.end_date)}`:' · Ongoing'}</p>{item.description&&<p className="line-clamp-2 text-xs text-muted">{item.description}</p>}</div>
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3"><button disabled={item.status==='completed'||busyId===item.id} onClick={()=>changeStatus(item,item.status==='paused'?'active':'paused')} className="btn-secondary disabled:opacity-40" title="Paused schedules stop generating transactions until resumed">{item.status==='paused'?<CirclePlay size={16}/>:<CirclePause size={16}/>} {item.status==='paused'?'Resume':'Pause'}</button><button disabled={busyId===item.id} onClick={()=>openEdit(item)} aria-label={`Edit ${item.title}`} className="action-icon-button ml-auto"><Pencil size={16}/></button><button disabled={busyId===item.id} onClick={()=>remove(item)} aria-label={`Delete ${item.title}`} className="action-icon-button action-icon-button--danger"><Trash2 size={16}/></button></div>
    </Card>)}</div>:<Card className="py-14 text-center"><div className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand/12 text-brand"><Repeat2 size={23}/></div><h2 className="mt-4 font-display text-lg font-semibold">No recurring schedules</h2><p className="mx-auto mt-1 max-w-md text-sm text-muted">Create a schedule to automatically add regular income or expenses when they come due.</p><button onClick={openNew} className="btn-primary mt-5"><Plus size={16}/> Create schedule</button></Card>}
    {editing&&<div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/55 p-4 backdrop-blur-[2px]"><section role="dialog" aria-modal="true" aria-labelledby="recurring-dialog-title" className="rise my-auto w-full max-w-2xl rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow)] sm:p-7">
      <div className="mb-5 flex items-start justify-between gap-4"><div><h2 id="recurring-dialog-title" className="font-display text-xl font-semibold">{editing.mode==='new'?'Create schedule':'Edit schedule'}</h2><p className="mt-1 text-sm text-muted">Past due dates will be processed when you save.</p></div><button type="button" onClick={()=>setEditing(null)} aria-label="Close dialog" className="btn-quiet"><X size={18}/></button></div>
      <form onSubmit={save} className="space-y-4">{formError&&<p role="alert" className="feedback-error">{formError}</p>}
        <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">Type<select name="type" value={form.type} onChange={changeForm} className={INPUT}><option value="expense">Expense</option><option value="income">Income</option></select></label><label className="block text-sm font-medium">Frequency<select name="frequency" value={form.frequency} onChange={changeForm} className={INPUT}>{FREQUENCIES.map((item)=><option key={item} value={item}>{item[0].toUpperCase()+item.slice(1)}</option>)}</select></label></div>
        <label className="block text-sm font-medium">Title<input name="title" value={form.title} onChange={changeForm} maxLength={100} required className={INPUT} placeholder="e.g. Rent"/></label>
        <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">Amount<AmountInput name="amount" min="0.01" max="1000000000" step="0.01" value={form.amount} onChange={changeForm} required className={INPUT} placeholder="0.00"/></label><label className="block text-sm font-medium">Category<select name="category" value={categories.includes(form.category)?form.category:categories[0]} onChange={changeForm} className={INPUT}>{categories.map((item)=><option key={item}>{item}</option>)}</select></label></div>
        <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">Start date<input type="date" name="start_date" value={form.start_date} onChange={changeForm} required className={INPUT}/></label><label className="block text-sm font-medium">End date <span className="text-muted">(optional)</span><input type="date" name="end_date" value={form.end_date} onChange={changeForm} className={INPUT}/></label></div>
        <label className="block text-sm font-medium">Description <span className="text-muted">(optional)</span><textarea name="description" maxLength={500} rows={3} value={form.description} onChange={changeForm} className={`${INPUT} resize-y`}/></label>
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end"><button type="button" onClick={()=>setEditing(null)} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving?'Saving…':'Save schedule'}</button></div>
      </form>
    </section></div>}
  </>
}
