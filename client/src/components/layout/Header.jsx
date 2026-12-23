import { Menu, Moon, Sun } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useTheme } from '../../context/ThemeContext.jsx'
import { displayDate } from '../../lib/format.js'
import ProfileMenu from './ProfileMenu.jsx'

export default function Header({ onMenu }) {
  const { theme, toggle } = useTheme()
  const now = new Date()
  const { pathname } = useLocation()
  const pageTitle = ({ '/': 'Overview', '/analytics': 'Analytics', '/transactions': 'Transactions', '/recurring': 'Recurring transactions', '/budgets': 'Budgets', '/goals': 'Savings goals', '/reports': 'Reports', '/settings': 'Settings' })[pathname] || 'SpendWise'

  return (
    <header className="workspace-header sticky top-0 z-20 flex min-h-[76px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-5 xl:px-7">
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        <button onClick={onMenu} className="header-icon-button md:hidden" aria-label="Open menu"><Menu size={19} /></button>
        <div className="min-w-0">
          <p className="truncate font-display text-[23px] font-semibold leading-tight tracking-tight sm:text-[26px]">{pageTitle}</p>
          <p className="mt-0.5 truncate text-[11px] text-muted sm:text-xs">{displayDate(now)}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <button onClick={toggle} className="header-icon-button" aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>
        <ProfileMenu />
      </div>
    </header>
  )
}
