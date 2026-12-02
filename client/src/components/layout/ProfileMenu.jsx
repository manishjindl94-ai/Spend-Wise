import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronDown, LogOut, Moon, Settings, Sun } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext.jsx'
import { useAuth } from '../../context/AuthContext.jsx'

export default function ProfileMenu() {
  const [open, setOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  const ref = useRef(null)
  const { theme, toggle } = useTheme()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const displayName = user?.name || 'SpendWise user'
  const initials = displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  async function handleLogout() {
    setLogoutError('')
    setLoggingOut(true)
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (error) {
      setOpen(true)
      setLogoutError(`${error.message} Logout could not be confirmed; you may still be signed in. Please retry.`)
    } finally {
      setLoggingOut(false)
    }
  }

  useEffect(() => {
    if (!open) return undefined
    const onDown = (event) => { if (!ref.current?.contains(event.target)) setOpen(false) }
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  const item = 'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-ink transition-colors hover:bg-surface2 focus-visible:bg-surface2'

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((value) => !value)} className="profile-trigger" aria-haspopup="menu" aria-expanded={open}>
        <span className="profile-avatar">{initials}</span>
        <span className="hidden max-w-28 truncate text-[13px] font-medium sm:inline">{displayName.split(' ')[0]}</span>
        <ChevronDown size={14} className={`text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div role="menu" className="rise absolute right-0 top-12 z-50 w-[min(16rem,calc(100vw-2rem))] rounded-2xl border border-line p-2 shadow-[var(--shadow)]">
        <div className="px-3 py-2.5"><p className="text-sm font-semibold">{displayName}</p><p className="mt-0.5 truncate text-xs text-muted">{user?.email}</p></div>
        {logoutError && <p className="mx-2 my-1 rounded-lg border border-expense/25 bg-expense/10 px-2.5 py-2 text-xs text-expense" role="alert">{logoutError}</p>}
        <div className="my-1 h-px bg-line" />
        <Link to="/settings" onClick={() => setOpen(false)} className={item} role="menuitem"><Settings size={16} />Settings</Link>
        <button onClick={toggle} className={item} role="menuitem">{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}{theme === 'dark' ? 'Light theme' : 'Dark theme'}</button>
        <div className="my-1 h-px bg-line" />
        <button onClick={handleLogout} disabled={loggingOut} className={`${item} text-expense disabled:cursor-wait disabled:opacity-60`} role="menuitem"><LogOut size={16} />{loggingOut ? 'Logging out…' : logoutError ? 'Retry logout' : 'Log out'}</button>
      </div>}
    </div>
  )
}
