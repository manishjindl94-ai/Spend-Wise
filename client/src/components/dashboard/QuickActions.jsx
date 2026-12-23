import { ArrowLeftRight, ArrowUpRight, FileText, PiggyBank, Repeat2, Target } from 'lucide-react'
import { Link } from 'react-router-dom'
import Card from '../ui/Card.jsx'

const actions = [
  { label: 'Transactions', to: '/transactions', icon: ArrowLeftRight },
  { label: 'Budgets', to: '/budgets', icon: Target },
  { label: 'Savings goals', to: '/goals', icon: PiggyBank },
  { label: 'Recurring', to: '/recurring', icon: Repeat2 },
  { label: 'Reports', to: '/reports', icon: FileText },
]

export default function QuickActions() {
  return (
    <Card className="quick-actions" aria-labelledby="quick-actions-title">
      <div className="quick-actions-heading">
        <p className="quick-actions-kicker">Navigation</p>
        <h2 id="quick-actions-title">Quick actions</h2>
        <p className="quick-actions-subtitle">Jump to your finance workspace pages.</p>
      </div>
      <nav className="quick-actions-grid" aria-label="Quick actions">
        {actions.map(({ label, to, icon: Icon }) => (
          <Link key={to} to={to} className="quick-action-tile">
            <Icon size={18} strokeWidth={1.8} className="quick-action-icon" aria-hidden="true" />
            <span>{label}</span>
            <ArrowUpRight size={15} className="quick-action-arrow" aria-hidden="true" />
          </Link>
        ))}
      </nav>
    </Card>
  )
}
