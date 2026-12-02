import { ArrowUpRight, CalendarDays, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import Card from '../ui/Card.jsx'

export default function DashboardWelcome({ user }) {
  const firstName = user?.name?.trim().split(/\s+/)[0] || 'there'
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

  return <Card variant="purple" className="dashboard-welcome flex flex-wrap items-end justify-between gap-6 overflow-hidden p-6 sm:p-8">
    <div className="relative z-10 max-w-2xl">
      <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-brand-lavender/20 bg-brand/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[.18em] text-brand-lavender"><Sparkles size={13}/>Your financial overview</p>
      <h1 className="font-display text-3xl font-semibold tracking-[-.045em] sm:text-4xl">Welcome back, {firstName}</h1>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-[15px]">A clear view of your recorded income, spending, and progress toward your goals.</p>
    </div>
    <div className="relative z-10 flex w-full flex-wrap items-center justify-between gap-3 sm:w-auto sm:justify-end">
      <span className="inline-flex items-center gap-2 text-xs text-muted"><CalendarDays size={15}/>{today}</span>
      <Link to="/transactions" className="btn-primary"><span>Review activity</span><ArrowUpRight size={15}/></Link>
    </div>
  </Card>
}
