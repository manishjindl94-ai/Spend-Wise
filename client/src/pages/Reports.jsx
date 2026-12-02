import { useCallback, useEffect, useMemo, useState } from 'react'
import { Download, FileText, RefreshCw } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader.jsx'
import Card, { CardHeader } from '../components/ui/Card.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { apiGet } from '../lib/api.js'
import { money, percent } from '../lib/format.js'

const currentMonth = () => new Date().toISOString().slice(0, 7)
function queryFor(mode, month, from, to) {
  if (mode === 'custom') return `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
  if (mode === 'yearly') return `year=${month.slice(0, 4)}`
  const [year, m] = month.split('-')
  return `month=${m}&year=${year}`
}
function download(url, filename) { const anchor=document.createElement('a');anchor.href=url;anchor.download=filename;document.body.append(anchor);anchor.click();anchor.remove() }
export default function Reports() {
  const { refreshUser } = useAuth()
  const [mode,setMode]=useState('monthly'),[month,setMonth]=useState(currentMonth),[from,setFrom]=useState(`${new Date().getFullYear()}-01-01`),[to,setTo]=useState(new Date().toISOString().slice(0,10))
  const [type,setType]=useState('transactions'),[preview,setPreview]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('')
  const params=useMemo(()=>queryFor(mode,month,from,to),[mode,month,from,to])
  const load=useCallback(async()=>{setLoading(true);setError('');try{setPreview(await apiGet(`/api/reports/preview?${params}`))}catch(e){if(e.status===401)await refreshUser();setError(e.message)}finally{setLoading(false)}},[params,refreshUser])
  useEffect(()=>{const timer=window.setTimeout(()=>{void load()},0);return()=>window.clearTimeout(timer)},[load])
  async function exportFile(kind){setError('');setNotice('');try{const url=kind==='pdf'?`/api/reports/pdf?${params}`:`/api/reports/csv?${params}&type=${encodeURIComponent(type)}`;const response=await fetch(url,{credentials:'same-origin'});if(!response.ok){let data={};try{data=await response.json()}catch{/* Error responses may not contain JSON. */}if(response.status===401)await refreshUser();throw new Error(data.error||'The report could not be downloaded.')}const blob=await response.blob(),href=URL.createObjectURL(blob);download(href,`spendwise-${kind==='pdf'?'report.pdf':`${type}.csv`}`);setTimeout(()=>URL.revokeObjectURL(href),1000);setNotice(`${kind.toUpperCase()} report downloaded.`)}catch(e){setError(e.message)}}
  return <>
    <PageHeader title="Reports" subtitle="Review and export financial records from your account" />
    {error&&<div role="alert" className="mb-4 flex items-center justify-between rounded-xl border border-expense/25 bg-expense/10 px-4 py-3 text-sm text-expense">{error}<button onClick={load} className="font-semibold underline">Retry</button></div>}
    {notice&&<p role="status" className="mb-4 rounded-xl border border-income/25 bg-income/10 px-4 py-3 text-sm text-income">{notice}</p>}
    <Card variant="glass" className="mb-6 p-5"><CardHeader title="Build a report" subtitle="Choose a period and export actual account records" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <label className="block text-sm font-medium">Period<select value={mode} onChange={e=>setMode(e.target.value)} className="field-control mt-1.5"><option value="monthly">Monthly</option><option value="yearly">Yearly</option><option value="custom">Custom range</option></select></label>
        {mode==='monthly'?<label className="block text-sm font-medium">Month<input type="month" value={month} onChange={e=>setMonth(e.target.value)} className="field-control mt-1.5"/></label>:mode==='yearly'?<label className="block text-sm font-medium">Year<input type="number" min="2000" max="2100" value={month.slice(0,4)} onChange={e=>setMonth(`${e.target.value}-01`)} className="field-control mt-1.5"/></label>:<><label className="block text-sm font-medium">From<input type="date" value={from} onChange={e=>setFrom(e.target.value)} className="field-control mt-1.5"/></label><label className="block text-sm font-medium">To<input type="date" value={to} onChange={e=>setTo(e.target.value)} className="field-control mt-1.5"/></label></>}
        <label className="block text-sm font-medium">CSV contents<select value={type} onChange={e=>setType(e.target.value)} className="field-control mt-1.5"><option value="transactions">All transactions</option><option value="income">Income records</option><option value="expenses">Expense records</option><option value="category-spending">Category spending</option><option value="savings-contributions">Savings contributions</option></select></label>
      </div>
      <div className="mt-5 flex flex-wrap gap-2"><button onClick={()=>exportFile('pdf')} disabled={loading} className="btn-primary"><FileText size={16}/>Download PDF</button><button onClick={()=>exportFile('csv')} disabled={loading} className="btn-secondary"><Download size={16}/>Export CSV</button><button onClick={load} disabled={loading} className="btn-quiet" aria-label="Refresh report preview"><RefreshCw size={16}/></button></div>
    </Card>
    <Card variant="purple" className="p-5"><CardHeader title="Report preview" subtitle={preview?`${preview.period.from} – ${preview.period.to}`:'Selected period totals'} />
      {loading?<p className="grid min-h-32 place-items-center text-sm text-muted">Loading report preview…</p>:preview&&<>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{[['Income',money(preview.income)],['Expenses',money(preview.expenses)],['Net cash flow',money(preview.net)],['Savings rate',preview.savingsRate===null?'Unavailable':percent(preview.savingsRate)],[preview.budgetMonths===1?'Monthly budget':`Budgets · ${preview.budgetMonths} months`,money(preview.budget)]].map(([k,v])=><div key={k} className="rounded-xl bg-surface2 p-4"><p className="text-xs text-muted">{k}</p><p className="mt-2 font-display text-xl font-semibold tabular-nums">{v}</p></div>)}</div>
        <p className="mt-4 text-sm text-muted">{preview.transactionCount} income and expense records in this period</p>
        <div className="mt-5 grid gap-5 lg:grid-cols-2"><div><h3 className="mb-2 text-sm font-semibold">Spending by category</h3>{preview.categories.length?<ul className="divide-y divide-line">{preview.categories.map(row=><li key={row.category} className="flex justify-between py-2 text-sm"><span>{row.category}</span><b>{money(row.amount)}</b></li>)}</ul>:<p className="text-sm text-muted">No expenses in this period.</p>}</div><div><h3 className="mb-2 text-sm font-semibold">Savings goals</h3>{preview.goals.length?<ul className="divide-y divide-line">{preview.goals.map(goal=><li key={goal.title} className="flex justify-between gap-3 py-2 text-sm"><span className="truncate">{goal.title}</span><span className="shrink-0 text-muted">{money(goal.saved)} / {money(goal.target)}</span></li>)}</ul>:<p className="text-sm text-muted">No savings goals yet.</p>}</div></div>
      </>}
    </Card>
  </>
}
