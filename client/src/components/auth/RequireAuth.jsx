import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'

export default function RequireAuth() {
  const { user, loading, sessionError, refreshUser } = useAuth()
  const location = useLocation()

  if (loading) {
    return <div className="grid min-h-screen place-items-center bg-bg text-sm text-muted"><span className="flex items-center gap-3"><span className="size-5 animate-spin rounded-full border-2 border-brand/25 border-t-brand" />Checking your session…</span></div>
  }
  if (sessionError) {
    return <main className="grid min-h-screen place-items-center bg-bg px-5 text-center"><div className="max-w-md rounded-2xl border border-line bg-surface p-8 shadow-[var(--shadow)]"><h1 className="font-display text-xl font-semibold">Can’t reach SpendWise</h1><p className="mt-2 text-sm text-muted">{sessionError} Make sure the backend is running, then try again.</p><button onClick={refreshUser} className="mt-6 btn-primary">Try again</button></div></main>
  }
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  return <Outlet />
}
