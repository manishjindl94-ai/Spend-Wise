import { Link } from 'react-router-dom'
import { CalendarClock, Repeat2 } from 'lucide-react'
import Card, { CardHeader } from '../ui/Card.jsx'
import ProgressBar from '../ui/ProgressBar.jsx'
import { money } from '../../lib/format.js'
import { budgetPercent } from '../../lib/budgetFormat.js'

function dateLabel(value){return new Date(`${value}T00:00:00`).toLocaleDateString('en-US',{month:'short',day:'numeric'})}
export default function DashboardSignals({alerts=[],upcoming=[]}){
  return <div className="grid gap-6 lg:grid-cols-2">
    <Card variant="amber" delay={400} className="p-5"><CardHeader title="Category budget alerts" subtitle="Categories nearing or over their limit" action={<Link to="/budgets" className="text-[13px] font-semibold text-brand">Manage</Link>}/>
      {alerts.length?<ul className="space-y-2">{alerts.slice(0,4).map((item)=><li key={item.id}>
        <Link to={`/budgets#category-budget-${encodeURIComponent(item.category)}`} className="interactive-row block rounded-xl p-2.5">
          <div className="mb-1.5 flex items-center justify-between gap-3 text-sm"><span className="truncate font-medium">{item.category}</span><span className={item.status==='exceeded'?'font-semibold text-expense':'text-warn'}>{money(item.spent)} / {money(item.amount)}</span></div>
          <ProgressBar formatValue={budgetPercent} value={item.percent} tone={item.status==='exceeded'?'over':'warn'} label={`${item.category} budget ${budgetPercent(item.percent)} used`}/>
        </Link>
      </li>)}</ul>:<p className="text-sm text-muted">No category budgets are near their limits.</p>}
    </Card>
    <Card variant="teal" delay={450} className="p-5"><CardHeader title="Upcoming recurring" subtitle="Next scheduled income and expenses" action={<Link to="/recurring" className="text-[13px] font-semibold text-brand">Manage</Link>}/>
      {upcoming.length?<ul className="space-y-2">{upcoming.slice(0,4).map((item)=><li key={item.id}>
        <Link to="/recurring" className="interactive-row flex items-center gap-3 rounded-xl px-3 py-2.5" aria-label={`View recurring schedules for ${item.title}`}>
          <span className={`grid size-9 place-items-center rounded-lg ${item.type==='income'?'bg-income/12 text-income':'bg-brand/12 text-brand'}`}><Repeat2 size={17}/></span>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.title}</p><p className="text-xs capitalize text-muted">{item.frequency} · due {dateLabel(item.next_due_date)}</p></div>
          <b className={`text-sm tabular-nums ${item.type==='income'?'text-income':'text-ink'}`}><CalendarClock className="mr-1 inline" size={14}/>{money(item.amount)}</b>
        </Link>
      </li>)}</ul>:<p className="text-sm text-muted">No active recurring transactions are due soon.</p>}
    </Card>
  </div>
}
