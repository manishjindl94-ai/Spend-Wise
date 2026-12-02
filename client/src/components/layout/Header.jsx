import { Menu, Moon, Sun } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext.jsx'
import { greeting, longDate } from '../../lib/format.js'
import { useAuth } from '../../context/AuthContext.jsx'
import ProfileMenu from './ProfileMenu.jsx'

export default function Header({ onMenu }) {
  const { theme, toggle } = useTheme()
  const { user } = useAuth()
  const now = new Date()

  return (
    <header className="sticky top-0 z-20 flex min-h-[76px] items-center justify-between gap-3 border-b border-line bg-[var(--surface-chrome)] px-4 shadow-[0_8px_28px_rgb(0_0_0_/_12%)] backdrop-blur-2xl sm:px-7 lg:px-10 xl:px-12">
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        <button onClick={onMenu} className="header-icon-button md:hidden" aria-label="Open menu"><Menu size={19} /></button>
        <div className="min-w-0">
          <p className="truncate font-display text-[14px] font-semibold tracking-tight sm:text-[15px]">{greeting(now)}, {user?.name?.split(' ')[0] || 'there'}</p>
          <p className="mt-0.5 truncate text-[11px] text-muted sm:text-xs">{longDate(now)}</p>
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
