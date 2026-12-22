import { useEffect, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader.jsx'
import Card, { CardHeader } from '../components/ui/Card.jsx'
import { INCOME_ONLY_CATEGORIES } from '../data/categories.js'
import { useAuth } from '../context/AuthContext.jsx'
import { apiGet } from '../lib/api.js'
import { displayDate, money, percent, signedMoney } from '../lib/format.js'
import AnalyticsCharts from '../components/dashboard/AnalyticsCharts.jsx'

const pad=(value)=>String(value).padStart(2,'0')
const iso=(date)=>`${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`
function periodFor(preset){
  const now=new Date(),today=iso(now),year=now.getFullYear(),month=now.getMonth()
  if(preset==='thisMonth')return {from:`${year}-${pad(month+1)}-01`,to:today}
  if(preset==='lastMonth'){const first=new Date(year,month-1,1),last=new Date(year,month,0);return {from:iso(first),to:iso(last)}}
  if(preset==='last3'||preset==='last6'||preset==='last12'){const count=Number(preset.slice(4));return {from:iso(new Date(year,month-count+1,1)),to:today}}
  if(preset==='thisYear')return {from:`${year}-01-01`,to:today}
  return {from:today,to:today}
}
const finite = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0)

function ComparisonTile({ label, current, previous, diff, pct, favorableWhenUp = true }) {
  const cur = finite(current)
  const prev = finite(previous)
  const delta = Number.isFinite(Number(diff)) ? Number(diff) : Math.round((cur - prev) * 100) / 100
  const pctVal = pct === null || pct === undefined || !Number.isFinite(Number(pct)) ? null : Number(pct)
  const hasBaseline = pctVal !== null
  const direction = !hasBaseline ? 'No baseline' : delta > 0 ? 'Increased' : delta < 0 ? 'Decreased' : 'Unchanged'
  const Icon = !hasBaseline ? Minus : delta > 0 ? ArrowUpRight : delta < 0 ? ArrowDownRight : Minus
  const tone = !hasBaseline || delta === 0
    ? 'bg-surface2 text-muted'
    : (delta > 0) === favorableWhenUp
      ? 'bg-income/12 text-income'
      : 'bg-expense/12 text-expense'

  let pctText = 'Percentage comparison unavailable'
  if (pctVal !== null) {
    pctText = `${pctVal > 0 ? '+' : pctVal < 0 ? '−' : ''}${percent(Math.abs(pctVal))}`
  }

  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-muted">{label}</p>
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}>
          <Icon size={13} /> {direction}
        </span>
      </div>
      <p className="mt-2 font-display text-2xl font-semibold tabular-nums">{money(cur)}</p>
      <p className="mt-1 text-xs text-muted">Prior period: <span className="font-semibold text-ink tabular-nums">{money(prev)}</span></p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5 text-xs">
        {hasBaseline && <span className={`font-semibold tabular-nums ${delta === 0 ? 'text-muted' : (delta > 0) === favorableWhenUp ? 'text-income' : 'text-expense'}`}>
          {signedMoney(delta)}
        </span>}
        <span className="text-muted tabular-nums">{pctText}</span>
      </div>
    </div>
  )
}

export default function Analytics(){
  const {refreshUser}=useAuth()
  const [preset,setPreset]=useState('thisMonth')
  const [custom,setCustom]=useState(()=>periodFor('thisMonth'))
  const [range,setRange]=useState(()=>periodFor('thisMonth'))
  const [data,setData]=useState(null)
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const [attempt,setAttempt]=useState(0)

  useEffect(() => {
    let current = true
    const timer = window.setTimeout(async () => {
      setLoading(true); setError('')
      try {
        const result = await apiGet('/api/analytics?from=' + range.from + '&to=' + range.to)
        if (current) setData(result)
      } catch (err) {
        if (!current) return
        if (err.status === 401) await refreshUser()
        if (current) setError(err.message)
      } finally { if (current) setLoading(false) }
    }, 0)
    return () => { current = false; window.clearTimeout(timer) }
  }, [range, refreshUser, attempt])
  function choose(value){setPreset(value);if(value==='custom')return;const next=periodFor(value);setRange(next);setCustom(next)}
  function applyCustom(event){event.preventDefault();if(!custom.from||!custom.to||custom.from>custom.to){setError('Choose a valid custom date range.');return}setRange(custom)}
  function retry(){setAttempt((n)=>n+1)}

  const filters=[['thisMonth','This month'],['lastMonth','Last month'],['last3','Last 3 months'],['last6','Last 6 months'],['last12','Last 12 months'],['thisYear','This year'],['custom','Custom']]
  const safeTotals = {
    income: finite(data?.totals?.income),
    expenses: finite(data?.totals?.expenses),
    net: finite(data?.totals?.net),
    savingsRate: data?.totals?.savingsRate === null || data?.totals?.savingsRate === undefined || !Number.isFinite(Number(data?.totals?.savingsRate)) ? null : Number(data.totals.savingsRate),
  }
  const expenseCategories = (Array.isArray(data?.expenseCategories) ? data.expenseCategories : [])
    .filter((item) => item && typeof item.category === 'string' && !INCOME_ONLY_CATEGORIES.includes(item.category) && finite(item.total) > 0)
    .map((item) => ({ category: item.category, total: finite(item.total) }))
  const incomeCategories = (Array.isArray(data?.incomeCategories) ? data.incomeCategories : [])
    .filter((item) => item && typeof item.category === 'string' && finite(item.total) > 0)
    .map((item) => ({ category: item.category, total: finite(item.total) }))
  const stats=data?[
    {label:'Income',value:money(safeTotals.income),tone:'text-income'},
    {label:'Expenses',value:money(safeTotals.expenses),tone:'text-ink'},
    {label:'Net cash flow',value:money(safeTotals.net),tone:safeTotals.net>=0?'text-income':'text-expense'},
    {label:'Savings rate',value:safeTotals.savingsRate===null?'—':percent(safeTotals.savingsRate),tone:safeTotals.savingsRate===null?'text-muted':safeTotals.savingsRate>=0?'text-income':'text-expense'},
    {label:'Highest spending category',value:expenseCategories[0]?.category||'No expenses',tone:'text-ink'},
  ]:[]
  const monthly=(Array.isArray(data?.monthly)?data.monthly:[]).map((item)=>({
    ...item,
    income:finite(item.income),
    expenses:finite(item.expenses),
    net:Number.isFinite(Number(item.net))?Number(item.net):Math.round((finite(item.income)-finite(item.expenses))*100)/100,
  }))
  const comp=data?.comparison||{}
  const prevTotals={
    income:finite(comp.previous?.income??comp.income),
    expenses:finite(comp.previous?.expenses??comp.expenses),
    net:Number.isFinite(Number(comp.previous?.net??comp.net))?Number(comp.previous?.net??comp.net):Math.round((finite(comp.previous?.income??comp.income)-finite(comp.previous?.expenses??comp.expenses))*100)/100,
  }

  return <div className="financial-visuals">
    <PageHeader title="Analytics" subtitle="Income, spending and cash flow calculated from your records"/>
    <Card className="mb-6 p-4 sm:p-5"><CardHeader title="Date range" subtitle="Every figure and insight uses the selected dates"/>
      <div className="scroll-thin flex gap-2 overflow-x-auto pb-2" role="group" aria-label="Analytics date range">{filters.map(([value,label])=><button key={value} onClick={()=>choose(value)} aria-pressed={preset===value} className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${preset===value?'bg-brand text-[var(--on-brand)]':'bg-surface2 text-muted hover:text-ink'}`}>{label}</button>)}</div>
      {preset==='custom'&&<form onSubmit={applyCustom} className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end"><label className="text-xs font-medium text-muted">From<input type="date" value={custom.from} onChange={(e)=>setCustom((old)=>({...old,from:e.target.value}))} className="field-control mt-1" required/></label><label className="text-xs font-medium text-muted">Through<input type="date" value={custom.to} onChange={(e)=>setCustom((old)=>({...old,to:e.target.value}))} className="field-control mt-1" required/></label><button type="submit" className="btn-primary">Apply range</button></form>}
    </Card>
    {error&&<div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-expense/25 bg-expense/10 px-4 py-3 text-sm text-expense"><span>{error}</span><button onClick={retry} className="font-semibold underline">Retry</button></div>}
    {loading?<div className="grid min-h-64 place-items-center text-sm text-muted">Loading analytics…</div>:data&&<>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{stats.map((item,index)=><Card key={item.label} variant={['purple','teal','amber','pink','glass'][index%5]} delay={index*45} className="p-5"><p className="text-sm text-muted">{item.label}</p><p className={`mt-2 truncate font-display text-2xl font-semibold tracking-tight ${item.tone}`}>{item.value}</p></Card>)}</div>
      {!data.hasData&&<p className="mb-5 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted">No income or expense records fall within {displayDate(data.range.from)} – {displayDate(data.range.to)}. Add records to build analytics; no trend values are estimated.</p>}
      <AnalyticsCharts monthly={monthly} expenseCategories={expenseCategories} incomeCategories={incomeCategories}/>
      <Card variant="amber" className="mt-6 p-5">
        <CardHeader
          title="Period comparison"
          subtitle={`Compares your selected period (${displayDate(data.range.from)} – ${displayDate(data.range.to)}) against the immediately preceding ${monthly.length === 1 ? 'period' : `${monthly.length}-month period`} (${displayDate(comp.from)} – ${displayDate(comp.to)})`}
        />
        <div className="grid gap-4 md:grid-cols-3">
          <ComparisonTile
            label="Income"
            current={safeTotals.income}
            previous={prevTotals.income}
            diff={comp.diff?.income}
            pct={comp.percent?.income}
            favorableWhenUp
          />
          <ComparisonTile
            label="Expenses"
            current={safeTotals.expenses}
            previous={prevTotals.expenses}
            diff={comp.diff?.expenses}
            pct={comp.percent?.expenses ?? comp.changePercent}
            favorableWhenUp={false}
          />
          <ComparisonTile
            label="Net savings"
            current={safeTotals.net}
            previous={prevTotals.net}
            diff={comp.diff?.net}
            pct={comp.percent?.net}
            favorableWhenUp
          />
        </div>
      </Card>
      <Card variant="purple" className="mt-6 p-5"><CardHeader title="Financial insights" subtitle="Calculated only from your recorded transactions"/>{data.insights.length?<ul className="space-y-3">{data.insights.map((item)=><li key={item} className="flex gap-3 text-sm leading-relaxed text-muted"><span className="mt-2 size-2 shrink-0 rounded-full bg-brand"/>{item}</li>)}</ul>:<p className="text-sm text-muted">Add transactions to generate insights for this range.</p>}</Card>
    </>}
  </div>
}
