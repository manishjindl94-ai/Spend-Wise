import { Link } from 'react-router-dom'
import { CalendarDays } from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import Card from '../ui/Card.jsx'
import ProgressBar from '../ui/ProgressBar.jsx'
import ChartTooltip from '../ui/ChartTooltip.jsx'
import { money, percent } from '../../lib/format.js'

const finite = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0)
const round = (value) => Math.round(value * 100) / 100

export default function BudgetProgress({ summary }) {
  const budget = Math.max(0, finite(summary?.budget))
  const spent = Math.max(0, finite(summary?.spent))
  const rawRemaining = summary?.remaining
  const remaining = Number.isFinite(Number(rawRemaining)) ? round(Number(rawRemaining)) : round(budget - spent)
  const used = Number.isFinite(Number(summary?.percent))
    ? Number(summary.percent)
    : budget > 0
      ? round((spent / budget) * 1000) / 10
      : 0

  const withinBudget = Math.min(spent, budget)
  const remainingAmount = Math.max(remaining, 0)
  const overspentAmount = Math.max(-remaining, 0)

  const budgetParts = [
    { name: 'Within budget', value: withinBudget, color: 'var(--chart-yellow)' },
    { name: 'Remaining', value: remainingAmount, color: 'var(--surface-3)' },
    { name: 'Overspent', value: overspentAmount, color: 'var(--expense)' },
  ].filter((part) => part.value > 0 || (part.name === 'Remaining' && remaining >= 0))

  return (
    <section aria-labelledby="budgets-title">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="budgets-title" className="font-display text-[15px] font-semibold tracking-tight">Budget progress</h2>
        <Link to="/budgets" className="rounded-lg px-2 py-1 text-[13px] font-semibold text-brand hover:bg-brand/10">All budgets</Link>
      </div>
      {budget > 0 ? (
        <Card variant="amber" delay={380} className="p-5">
          <div className="grid items-center gap-5 sm:grid-cols-[200px_1fr] sm:gap-6">
            <div className="flex flex-col items-center">
              <div className="relative mx-auto h-[168px] w-[168px]">
                <ResponsiveContainer width="100%" height={168} minWidth={0}>
                  <PieChart>
                    <Pie
                      data={budgetParts}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={54}
                      outerRadius={74}
                      paddingAngle={budgetParts.length > 1 ? 3 : 0}
                      stroke="var(--surface)"
                      strokeWidth={2}
                    >
                      {budgetParts.map((part) => (
                        <Cell key={part.name} fill={part.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
                  <p className="font-display text-xl font-semibold tabular-nums">{percent(used)}</p>
                  <p className="text-[11px] text-muted">used</p>
                </div>
              </div>
              <ul className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-muted">
                {budgetParts.map((part) => (
                  <li key={part.name} className="flex items-center gap-1.5">
                    <span className="size-2.5 shrink-0 rounded-full border border-line" style={{ background: part.color }} />
                    <span className="text-ink/85">{part.name}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-warn/12 text-warn"><CalendarDays size={19} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">Monthly budget</p>
                  <p className="text-[13px] text-muted">{money(spent)} spent of {money(budget)}</p>
                </div>
              </div>
              <div className="mt-4">
                <ProgressBar value={used} tone={used > 100 ? 'over' : used >= 80 ? 'warn' : 'ok'} label="Monthly budget used" />
              </div>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <span className="text-muted">
                  {remaining < 0 ? 'Limit exceeded' : 'Remaining'}
                </span>
                <span className={remaining < 0 ? 'font-semibold text-expense' : 'font-medium text-ink'}>
                  {remaining < 0
                    ? `${money(Math.abs(remaining))} overspent`
                    : `${money(remaining)} remaining`}
                </span>
              </div>
            </div>
          </div>
        </Card>
      ) : (
        <Card variant="amber" delay={380} className="flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="text-sm text-muted">No monthly budget is set yet.</p>
          <Link to="/budgets" className="rounded-lg px-3 py-2 text-[13px] font-semibold text-brand hover:bg-brand/10">Set a budget</Link>
        </Card>
      )}
    </section>
  )
}
