import { ArrowDownRight, ArrowUpRight, CircleDollarSign, TrendingUp, Wallet } from 'lucide-react'
import { useId } from 'react'
import Card from '../ui/Card.jsx'
import { money, percent } from '../../lib/format.js'

const finite = (value) => Number.isFinite(Number(value)) ? Number(value) : null
const change = (current, previous) => previous ? ((current - previous) / previous) * 100 : 0

function MiniTrend({ values, color }) {
  const series = values.filter((value) => Number.isFinite(value))
  const id = useId().replaceAll(':', '')
  if (series.length < 2) return null
  const min = Math.min(...series)
  const max = Math.max(...series)
  const span = max - min || 1
  const coordinates = series.map((value, index) => ({ x: 3 + (index / (series.length - 1)) * 94, y: 27 - ((value - min) / span) * 19 }))
  const points = coordinates.map(({ x, y }) => `${x},${y}`).join(' ')
  const fillPoints = `3,32 ${points} 97,32`
  const last = coordinates.at(-1)
  return <svg viewBox="0 0 100 34" preserveAspectRatio="none" className="kpi-sparkline h-10 w-28 overflow-visible" role="img" aria-label="Trend from recorded monthly data">
    <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".3"/><stop offset="100%" stopColor={color} stopOpacity="0"/></linearGradient></defs>
    <polygon points={fillPoints} fill={`url(#${id})`}/>
    <polyline points={points} fill="none" stroke={color} strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    <circle cx={last.x} cy={last.y} r="2.3" fill={color}/>
  </svg>
}

function SavingsMeter({ value }) {
  const progress = value === null ? 0 : Math.min(100, Math.max(0, value))
  return <div role="img" className="grid size-12 shrink-0 place-items-center rounded-full p-[3px]" style={{ background: `conic-gradient(var(--chart-pink) ${progress}%, color-mix(in srgb, var(--chart-pink) 14%, transparent) 0)` }} aria-label={value === null ? 'Savings rate unavailable' : `${percent(value)} savings rate`}>
    <div className="grid size-full place-items-center rounded-full bg-[var(--surface)] text-[10px] font-bold tabular-nums text-brand-lavender">{value === null ? '—' : `${Math.round(value)}%`}</div>
  </div>
}

function Delta({ value }) {
  const Icon = value >= 0 ? ArrowUpRight : ArrowDownRight
  return <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold ${value > 0 ? 'bg-expense/12 text-expense' : value < 0 ? 'bg-income/12 text-income' : 'bg-surface2 text-muted'}`}><Icon size={13}/>{percent(Math.abs(value))}</span>
}

export default function SummaryCards({ summary, trend }) {
  const monthly = (Array.isArray(trend) ? trend : []).map((point) => ({ income: finite(point.income) ?? 0, expenses: finite(point.expenses ?? point.total) ?? 0 }))
  const income = finite(summary.income) ?? 0
  const spent = finite(summary.spent) ?? 0
  const net = finite(summary.net) ?? income - spent
  const count = finite(summary.count) ?? 0
  const savingsRate = income > 0 ? (finite(summary.savingsRate) ?? (net / income * 100)) : null
  const previousExpense = monthly.length > 1 ? monthly[monthly.length - 2].expenses : 0
  const previousNet = monthly.length > 1 ? monthly[monthly.length - 2].income - monthly[monthly.length - 2].expenses : null
  const netTrend = monthly.map((point) => point.income - point.expenses)
  const savingsHistory = monthly.filter((point) => point.income > 0).map((point) => ((point.income - point.expenses) / point.income) * 100)
  const netChange = previousNet === null ? null : net - previousNet
  const cards = [
    { label: 'Monthly expenses', value: money(spent), icon: Wallet, variant: 'purple', color: 'var(--chart-purple)', values: monthly.map((point) => point.expenses), note: previousExpense > 0 ? <><Delta value={change(spent, previousExpense)}/> vs last month · {count} records</> : `${count} expense records this month` },
    { label: 'Income this month', value: money(income), icon: TrendingUp, variant: 'teal', color: 'var(--chart-green)', values: monthly.map((point) => point.income), note: 'From recorded income' },
    { label: 'Net cash flow', value: money(net), icon: CircleDollarSign, variant: net >= 0 ? 'amber' : 'red', color: net >= 0 ? 'var(--chart-yellow)' : 'var(--expense)', values: netTrend, valueTone: net >= 0 ? 'text-income' : 'text-expense', note: netChange === null ? (net >= 0 ? 'Positive cash flow this month' : 'Expenses exceed income this month') : <span className={netChange >= 0 ? 'text-income' : 'text-expense'}>{netChange >= 0 ? <ArrowUpRight className="mr-0.5 inline" size={13}/> : <ArrowDownRight className="mr-0.5 inline" size={13}/>} {money(Math.abs(netChange))} vs last month</span> },
  ]

  return <div className="kpi-grid grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
    {cards.map(({ label, value, icon: Icon, variant, color, values, note, valueTone }, index) => <Card key={label} variant={variant} delay={index * 45} className="p-5 sm:p-5">
      <div className="flex items-center justify-between gap-3"><span className="text-sm font-medium text-muted">{label}</span><span className="kpi-icon-surface grid size-9 place-items-center rounded-xl border border-white/5"><Icon size={17}/></span></div>
      <p className={`mt-4 truncate font-display text-[25px] font-semibold leading-none tracking-tight tabular-nums ${valueTone || ''}`}>{value}</p>
      <div className="mt-4 flex min-h-8 items-center justify-between gap-2"><p className="min-w-0 text-[11px] leading-relaxed text-muted">{note}</p><MiniTrend values={values} color={color}/></div>
    </Card>)}
    <Card variant="pink" delay={135} className="p-5 sm:p-5">
      <div className="flex items-center justify-between gap-3"><span className="text-sm font-medium text-muted">Savings rate</span><SavingsMeter value={savingsRate}/></div>
      <p className="mt-4 truncate font-display text-[25px] font-semibold leading-none tracking-tight tabular-nums">{savingsRate === null ? 'Unavailable' : percent(savingsRate)}</p>
      <div className="mt-4 flex min-h-10 items-center justify-between gap-2"><p className="min-w-0 text-[11px] leading-relaxed text-muted">{savingsRate === null ? 'Recorded income is needed to calculate this rate' : 'Net cash flow as a share of recorded income'}</p><MiniTrend values={savingsHistory} color="var(--chart-pink)"/></div>
    </Card>
  </div>
}
