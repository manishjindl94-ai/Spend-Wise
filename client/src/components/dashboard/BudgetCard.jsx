import { TriangleAlert, CircleCheck } from 'lucide-react'
import Card from '../ui/Card.jsx'
import CategoryIcon from '../ui/CategoryIcon.jsx'
import ProgressBar from '../ui/ProgressBar.jsx'
import { money } from '../../lib/format.js'
import { budgetPercent } from '../../lib/budgetFormat.js'

const STATUS = {
  ok: { text: 'On track', cls: 'text-income bg-income/12', icon: CircleCheck },
  warn: { text: 'Near limit', cls: 'text-warn bg-warn/15', icon: TriangleAlert },
  over: { text: 'Over budget', cls: 'text-expense bg-expense/12', icon: TriangleAlert },
}

export default function BudgetCard({ budget, delay = 0 }) {
  const { category } = budget
  const limit = Number.isFinite(Number(budget?.limit)) ? Number(budget.limit) : 0
  const spent = Number.isFinite(Number(budget?.spent)) ? Number(budget.spent) : 0
  const pct = Number.isFinite(Number(budget?.pct)) ? Number(budget.pct) : limit > 0 ? (spent / limit) * 100 : 0
  const status = budget?.status && STATUS[budget.status] ? budget.status : spent > limit ? 'over' : pct >= 80 ? 'warn' : 'ok'
  const s = STATUS[status]
  const Icon = s.icon
  const left = Math.round((limit - spent) * 100) / 100
  return (
    <Card variant="amber" delay={delay} className="p-4">
      <div className="flex items-center gap-3">
        <CategoryIcon category={category} size={38} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{category}</p>
          <p className="text-[13px] text-muted">{money(spent)} of {money(limit)}</p>
        </div>
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${s.cls}`}>
          <Icon size={12} /> {s.text}
        </span>
      </div>
      <div className="mt-3.5"><ProgressBar formatValue={budgetPercent} value={pct} tone={status} label={`${category} budget used`} /></div>
      <div className="mt-2 flex justify-between text-[13px] text-muted">
        <span>{budgetPercent(pct)} used</span>
        <span className={left < 0 ? 'font-semibold text-expense' : ''}>{left < 0 ? `${money(-left)} overspent` : `${money(left)} remaining`}</span>
      </div>
    </Card>
  )
}
