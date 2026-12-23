import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { CircleCheck, Pencil, Plus, Target, Trash2, TriangleAlert, X } from 'lucide-react'
import Card, { CardHeader } from '../ui/Card.jsx'
import ProgressBar from '../ui/ProgressBar.jsx'
import AmountInput from '../ui/AmountInput.jsx'
import { EXPENSE_CATEGORIES, isExpenseCategory } from '../../data/categories.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { apiGet, apiRequest } from '../../lib/api.js'
import { money } from '../../lib/format.js'
import { budgetPercent } from '../../lib/budgetFormat.js'

const INPUT='field-control mt-1.5'
const STATUS={ok:{label:'On track',icon:CircleCheck,tone:'text-income'},warning:{label:'Near limit',icon:TriangleAlert,tone:'text-warn'},exceeded:{label:'Exceeded',icon:TriangleAlert,tone:'text-expense'}}
const finite = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0)

export default function CategoryBudgetsPanel({month,year}){
  const {refreshUser}=useAuth()
  const { hash } = useLocation()
  const lastTarget = useRef('')
  const [budgets,setBudgets]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[success,setSuccess]=useState(''),[editing,setEditing]=useState(null),[category,setCategory]=useState('Food'),[amount,setAmount]=useState(''),[formError,setFormError]=useState(''),[saving,setSaving]=useState(false),[busyId,setBusyId]=useState(null)
  const load=useCallback(async()=>{setLoading(true);try{const result=await apiGet(`/api/category-budgets?month=${month}&year=${year}`);setBudgets(result.budgets);setError('')}catch(err){if(err.status===401)await refreshUser();setError(err.message)}finally{setLoading(false)}},[month,year,refreshUser])
  useEffect(()=>{const timer=window.setTimeout(load,0);return()=>window.clearTimeout(timer)},[load])
  useEffect(() => {
    if (!hash) { lastTarget.current = ''; return }
    if (loading || lastTarget.current === hash || !hash.startsWith('#category-budget-')) return
    const target = document.getElementById(hash.slice(1))
    if (!target) return
    lastTarget.current = hash
    target.focus({ preventScroll: true })
    target.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [hash, budgets, loading])
  function begin(entry=null){setEditing(entry||{mode:'new'});setCategory(entry?.category && isExpenseCategory(entry.category) ? entry.category : 'Food');setAmount(entry?String(finite(entry.amount)):'');setFormError('')}
  async function save(event){event.preventDefault();setFormError('');if(!isExpenseCategory(category))return setFormError('Choose a valid expense category.');const value=Number(amount);if(!Number.isFinite(value)||value<=0||value>1e9)return setFormError('Enter a category limit greater than 0 and no more than 1,000,000,000.');setSaving(true);try{const payload={category,month,year,amount:value};if(editing.mode==='new')await apiRequest('/api/category-budgets',{method:'POST',body:payload});else await apiRequest(`/api/category-budgets/${editing.id}`,{method:'PUT',body:payload});setEditing(null);setSuccess('Category budget saved.');await load()}catch(err){if(err.status===401)await refreshUser();else setFormError(err.message)}finally{setSaving(false)}}
  async function remove(entry){if(!window.confirm(`Delete the ${entry.category} budget for this month?`))return;setBusyId(entry.id);try{await apiRequest(`/api/category-budgets/${entry.id}`,{method:'DELETE'});setSuccess('Category budget deleted.');await load()}catch(err){if(err.status===401)await refreshUser();else setError(err.message)}finally{setBusyId(null)}}
  const configured=new Set(budgets.map((item)=>item.category))
  return <>
    <Card variant="amber" className="mt-6 p-5"><CardHeader title="Category budgets" subtitle="Monthly limits based on your actual expense records" action={<button onClick={()=>begin()} className="btn-primary"><Plus size={16}/> Add limit</button>}/>
      {error&&<div role="alert" className="mb-4 feedback-error">{error} <button onClick={load} className="ml-2 font-semibold underline">Retry</button></div>}{success&&<p role="status" className="mb-4 feedback-success">{success}</p>}
      {loading?<p className="grid min-h-28 place-items-center text-sm text-muted">Loading category budgets…</p>:error&&budgets.length===0?<div className="py-8 text-center"><p className="text-sm text-muted">Category limits could not be loaded.</p><button onClick={load} className="btn-primary mt-3">Retry</button></div>:budgets.length?<div className="grid gap-3 md:grid-cols-2">{budgets.map((entry)=>{
        const limit=finite(entry.amount)
        const spent=finite(entry.spent)
        const remaining=Number.isFinite(Number(entry.remaining))?Number(entry.remaining):Math.round((limit-spent)*100)/100
        const usedPct=Number.isFinite(Number(entry.percent))?Number(entry.percent):(limit>0?Math.round((spent/limit)*1000)/10:0)
        const status=STATUS[entry.status]||STATUS.ok;const Icon=status.icon;return <div key={entry.id} id={'category-budget-' + entry.category} tabIndex={-1} className="rounded-xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-start gap-3"><span className="grid size-9 place-items-center rounded-lg bg-brand/10 text-brand"><Target size={17}/></span><div className="min-w-0 flex-1"><h3 className="font-semibold">{entry.category}</h3><p className={`mt-0.5 flex items-center gap-1 text-xs ${status.tone}`}><Icon size={13}/>{status.label}</p></div><button onClick={()=>begin(entry)} disabled={busyId===entry.id} aria-label={`Edit ${entry.category} limit`} className="action-icon-button"><Pencil size={15}/></button><button onClick={()=>remove(entry)} disabled={busyId===entry.id} aria-label={`Delete ${entry.category} limit`} className="action-icon-button action-icon-button--danger"><Trash2 size={15}/></button></div>
        <div className="mt-4 flex justify-between gap-2 text-sm"><span className="text-muted">Spent <b className="text-ink">{money(spent)}</b></span><span className="text-muted">Limit <b className="text-ink">{money(limit)}</b></span></div><div className="mt-2"><ProgressBar formatValue={budgetPercent} value={usedPct} tone={entry.status==='exceeded'?'over':entry.status==='warning'?'warn':'ok'} label={`${entry.category} budget ${budgetPercent(usedPct)} used`}/></div><p className={`mt-2 text-right text-xs ${remaining<0?'font-semibold text-expense':'text-muted'}`}>{remaining<0?`${money(Math.abs(remaining))} overspent`:`${money(remaining)} remaining`} · {budgetPercent(usedPct)} used</p>
      </div>})}</div>:<div className="py-8 text-center"><p className="font-semibold">No category limits set</p><p className="mt-1 text-sm text-muted">Set a limit for any expense category to monitor your spending.</p></div>}
      {!loading&&budgets.length<EXPENSE_CATEGORIES.length&&<p className="mt-4 text-xs text-muted">{EXPENSE_CATEGORIES.filter((item)=>!configured.has(item)).length} categories without a limit.</p>}
    </Card>
    {editing&&<div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-[2px]"><section role="dialog" aria-modal="true" aria-labelledby="category-budget-title" className="rise w-full max-w-md rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow)] sm:p-7"><div className="mb-5 flex items-start justify-between"><div><h2 id="category-budget-title" className="font-display text-xl font-semibold">{editing.mode==='new'?'Add category limit':'Edit category limit'}</h2><p className="mt-1 text-sm text-muted">For this monthly period.</p></div><button onClick={()=>setEditing(null)} aria-label="Close dialog" className="btn-quiet"><X size={18}/></button></div>
      <form onSubmit={save} className="space-y-4">{formError&&<p role="alert" className="feedback-error">{formError}</p>}<label className="block text-sm font-medium">Expense category<select value={category} onChange={(e)=>setCategory(e.target.value)} disabled={editing.mode!=='new'} className={INPUT}>{EXPENSE_CATEGORIES.map((item)=><option key={item} value={item}>{item}</option>)}</select></label><label className="block text-sm font-medium">Monthly limit<AmountInput min="0.01" max="1000000000" step="0.01" value={amount} onChange={(e)=>setAmount(e.target.value)} required className={INPUT} placeholder="0.00"/></label>{amount.trim()!==""&&Number.isFinite(Number(amount))&&Number(amount)>=0&&<p className="text-xs text-muted">Amount preview · {money(Number(amount))}</p>}<div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end"><button type="button" onClick={()=>setEditing(null)} className="btn-secondary">Cancel</button><button type="submit" disabled={saving} className="btn-primary">{saving?'Saving…':'Save limit'}</button></div></form>
    </section></div>}
  </>
}
