import { ArrowLeftRight, Target, TrendingUp, Wallet } from 'lucide-react'
import { useId } from 'react'
import { Link } from 'react-router-dom'
import Card from '../ui/Card.jsx'
import { money, percent } from '../../lib/format.js'
import { budgetPercent } from '../../lib/budgetFormat.js'
import { monthHasRecords, recordedTrend } from '../../lib/chartData.js'

function MiniTrend({ values, color }) {
  const id = useId().replaceAll(':', '')
  if (values.length < 2) return null
  const min = Math.min(...values), max = Math.max(...values)
  const coordinates = values.map((value, index) => ({
    x: 3 + (index / (values.length - 1)) * 94,
    y: max === min ? 17 : 27 - ((value - min) / (max - min)) * 19,
  }))
  const points = coordinates.map(({ x, y }) => x + ',' + y).join(' ')
  const last = coordinates.at(-1)
  return <svg viewBox="0 0 100 34" preserveAspectRatio="none" className="h-8 w-20 shrink-0" role="img" aria-label="Trend from consecutive recorded months">
    <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".3"/><stop offset="100%" stopColor={color} stopOpacity="0"/></linearGradient></defs>
    <polygon points={'3,32 ' + points + ' 97,32'} fill={'url(#' + id + ')'}/>
    <polyline points={points} fill="none" stroke={color} strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
    <circle cx={last.x} cy={last.y} r="2.3" fill={color}/>
  </svg>
}

export default function SummaryCards({ summary, trend }) {
  const points = Array.isArray(trend) ? trend : []
  const income = Number(summary.income) || 0, spent = Number(summary.spent) || 0
  const net = Number(summary.net) || 0
  const budget = Number(summary.budget) || 0
  const usage = Number(summary.percent) || 0
  const rate = income > 0 && summary.savingsRate != null && Number.isFinite(Number(summary.savingsRate)) ? Number(summary.savingsRate) : null
  const current = points.at(-1), previous = points.at(-2)
  const expenseComparison = monthHasRecords(current, 'expenses') && monthHasRecords(previous, 'expenses') && previous.expenses > 0
  const netComparison = monthHasRecords(current) && monthHasRecords(previous)
  const expenseChange = expenseComparison ? (spent - previous.expenses) / previous.expenses * 100 : null
  const netChange = netComparison ? net - (Number(previous.income) - Number(previous.expenses)) : null
  const cards = [
    { label: 'Net cash flow', value: money(net), icon: ArrowLeftRight, variant: 'glass', color: 'var(--chart-purple)', kind: 'net',
      tone: net >= 0 ? '' : 'text-expense', note: netChange === null ? 'Income minus expenses' : (netChange >= 0 ? 'Up ' : 'Down ') + money(Math.abs(netChange)) + ' vs last month' },
    { label: 'Income this month', value: money(income), icon: TrendingUp, variant: 'glass', color: 'var(--chart-green)', kind: 'income', note: 'From recorded income' },
    { label: 'Monthly expenses', value: money(spent), icon: Wallet, variant: 'glass', color: 'var(--chart-pink)', kind: 'expenses',
      note: expenseChange === null ? (summary.count || 0) + ' expense records this month' : percent(Math.abs(expenseChange)) + (expenseChange >= 0 ? ' higher' : ' lower') + ' than last month' },
    { label: 'Monthly budget', value: budget > 0 ? money(budget) : 'Not set', icon: Target, variant: 'glass', kind: null, note: budget > 0 ? budgetPercent(usage) + ' used' : 'Set a monthly limit' },
  ]
  return <div className="kpi-grid grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    {cards.map(({ label, value, icon: Icon, variant, color, kind, note, tone }, index) => <Card key={label} variant={variant} delay={index * 45} className="p-4 sm:p-4">
      <div className="flex items-center justify-between gap-2"><span className="text-sm font-medium text-muted">{label}</span><span className="kpi-icon-surface grid size-8 shrink-0 place-items-center rounded-xl border border-white/5"><Icon size={16}/></span></div>
      <p className={'mt-2 break-words font-display text-[22px] font-semibold leading-tight tracking-tight tabular-nums [overflow-wrap:anywhere] ' + (tone || '')}>{value}</p>
      {label === 'Monthly budget' && budget > 0 && <div className="kpi-budget-track mt-2" aria-hidden="true"><span style={{ width: Math.max(0, Math.min(100, usage)) + '%' }}/></div>}
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="min-w-0 text-xs leading-snug text-muted">{note}</p>
        {label === 'Monthly budget' && <Link to="/budgets" className="text-xs font-semibold text-brand hover:underline">Manage</Link>}
        {kind && <MiniTrend values={recordedTrend(points, kind)} color={color}/>}
      </div>
      {label === 'Net cash flow' && <p className="mt-1 text-xs text-muted">Savings rate · {rate === null ? 'Unavailable' : percent(rate)}</p>}
    </Card>)}
  </div>
}
