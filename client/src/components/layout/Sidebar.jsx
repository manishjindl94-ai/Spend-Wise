import { NavLink } from 'react-router-dom'
import { LayoutDashboard, ArrowLeftRight, Target, PiggyBank, ChartColumn, Settings, Wallet, X, TrendingUp, Repeat2, FileText } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/income', label: 'Income', icon: TrendingUp },
  { to: '/recurring', label: 'Recurring', icon: Repeat2 },
  { to: '/budgets', label: 'Budgets', icon: Target },
  { to: '/goals', label: 'Savings Goals', icon: PiggyBank },
  { to: '/analytics', label: 'Analytics', icon: ChartColumn },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export default function Sidebar({ open, onClose }) {
  const { user } = useAuth()
  const name = user?.name || 'SpendWise user'
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  return (
    <>
      {open && <button type="button" className="fixed inset-0 z-30 bg-black/55 backdrop-blur-sm md:hidden" onClick={onClose} aria-label="Close navigation" />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[280px] max-w-[86vw] flex-col border-r border-line bg-[var(--surface-chrome)] px-3 py-5 shadow-[var(--shadow)] backdrop-blur-2xl transition-transform duration-300 ease-out md:w-[84px] md:max-w-none md:translate-x-0 xl:w-[264px] ${open ? 'translate-x-0' : '-translate-x-full'}`}
        aria-label="Main navigation"
      >
        <div className="mb-8 flex items-center justify-between px-2 md:justify-center xl:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-[14px] border border-brand-lavender/30 bg-gradient-to-br from-brand-lavender to-brand-strong text-white shadow-[0_6px_22px_rgb(124_34_215_/_28%)]"><Wallet size={19} strokeWidth={2.2} /></span>
            <div className="min-w-0 md:hidden xl:block">
              <p className="font-display text-[16px] font-semibold leading-none tracking-tight">SpendWise</p>
              <p className="mt-1.5 text-[10px] font-medium uppercase tracking-[.18em] text-muted">Personal finance</p>
            </div>
          </div>
          <button onClick={onClose} className="grid size-9 place-items-center rounded-xl text-muted transition hover:bg-surface2 hover:text-ink md:hidden" aria-label="Close menu"><X size={18} /></button>
        </div>

        <p className="mb-2 hidden px-3 text-[10px] font-semibold uppercase tracking-[.18em] text-muted xl:block">Workspace</p>
        <nav className="flex flex-col gap-1.5" aria-label="Workspace">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              title={label}
              aria-label={label}
              className={({ isActive }) => `group relative flex min-h-11 items-center gap-3 overflow-hidden rounded-xl px-3 text-[13px] font-medium transition-[color,background,box-shadow,transform] duration-200 md:justify-center xl:justify-start ${isActive ? 'sidebar-nav-active' : 'text-muted hover:bg-surface2 hover:text-ink'}`}
            >
              {({ isActive }) => <>
                <Icon size={18} className="relative z-10 shrink-0" strokeWidth={isActive ? 2.2 : 1.8} />
                <span className="relative z-10 min-w-0 truncate md:sr-only xl:not-sr-only">{label}</span>
                {isActive && <span className="pointer-events-none absolute -right-7 size-16 rounded-full bg-brand/10 blur-2xl" />}
              </>}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto border-t border-line px-1 pt-4">
          <p className="mb-2 hidden px-2 text-[9px] font-semibold uppercase tracking-[.16em] text-muted xl:block">Signed in as</p>
          <div className="flex min-w-0 items-center gap-3 rounded-xl px-2 py-2.5 md:justify-center xl:justify-start" title={`${name}${user?.email ? ` · ${user.email}` : ''}`}>
            <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-brand/20 bg-brand/10 text-xs font-semibold text-brand ring-1 ring-brand/10">{initials}</span>
            <div className="min-w-0 md:hidden xl:block">
              <p className="truncate text-[13px] font-semibold">{name}</p>
              <p className="truncate text-[11px] text-muted">{user?.email}</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}
