import { Link } from 'react-router-dom'
import { CalendarDays } from 'lucide-react'
import Card from '../ui/Card.jsx'
import ProgressBar from '../ui/ProgressBar.jsx'
import { money } from '../../lib/format.js'
import { budgetPercent } from '../../lib/budgetFormat.js'

export default function BudgetProgress({ summary }) {
  const budget = Math.max(0, Number(summary?.budget) || 0)
  const spent = Math.max(0, Number(summary?.spent) || 0)
  const remaining = Number.isFinite(Number(summary?.remaining)) ? Number(summary.remaining) : budget - spent
  const used = Number.isFinite(Number(summary?.percent)) ? Number(summary.percent) : budget > 0 ? spent / budget * 100 : 0
  const visual = Math.max(0, Math.min(100, used))
  const tone = used > 100 ? 'over' : used >= 80 ? 'warn' : 'ok'
  return <section aria-labelledby="budgets-title">
    <div className="mb-3 flex items-center justify-between">
      <h2 id="budgets-title" className="font-display text-[15px] font-semibold tracking-tight">Budget progress</h2>
      <Link to="/budgets" className="rounded-lg px-2 py-1 text-[13px] font-semibold text-brand hover:bg-brand/10">All budgets</Link>
    </div>
    {budget > 0 ? <Card variant="amber" delay={380} className="p-4 sm:p-5">
      <div className="grid items-center gap-5 sm:grid-cols-[150px_1fr]">
        <div className="mx-auto grid size-32 place-items-center rounded-full p-3" role="img" aria-label={budgetPercent(used) + ' of monthly budget used'}
          style={{ background: 'conic-gradient(' + (tone === 'over' ? 'var(--expense)' : 'var(--chart-yellow)') + ' ' + visual + '%, var(--surface-3) 0)' }}>
          <div className="grid size-full place-items-center rounded-full bg-surface"><CalendarDays size={25} className="text-muted"/></div>
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold">Monthly budget</p>
          <p className="mt-1 text-sm text-muted">{money(spent)} spent of {money(budget)}</p>
          <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm">
            <span className={tone === 'over' ? 'font-semibold text-expense' : 'text-muted'}>{budgetPercent(used)} used</span>
            <span className={remaining < 0 ? 'font-semibold text-expense' : 'text-muted'}>{remaining < 0 ? money(-remaining) + ' overspent' : money(remaining) + ' remaining'}</span>
          </div>
          <div className="mt-2"><ProgressBar formatValue={budgetPercent} value={used} tone={tone} label="Monthly budget used"/></div>
        </div>
      </div>
    </Card> : <Card variant="amber" delay={380} className="flex flex-wrap items-center justify-between gap-3 p-5">
      <p className="text-sm text-muted">No monthly budget is set yet.</p>
      <Link to="/budgets" className="rounded-lg px-3 py-2 text-sm font-semibold text-brand hover:bg-brand/10">Set a budget</Link>
    </Card>}
  </section>
}
