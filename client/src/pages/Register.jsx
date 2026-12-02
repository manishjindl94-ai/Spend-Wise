import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import AuthShell from '../components/auth/AuthShell.jsx'
import { useAuth } from '../context/AuthContext.jsx'

const inputClass = 'field-control mt-2'

export default function Register() {
  const { register, user, loading } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (loading) return <div className="grid min-h-screen place-items-center bg-bg text-sm text-muted"><span className="flex items-center gap-3"><span className="size-5 animate-spin rounded-full border-2 border-brand/25 border-t-brand" />Checking your session…</span></div>
  if (user) return <Navigate to="/" replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (password !== confirm) { setError('Passwords do not match.'); return }
    setSubmitting(true)
    try {
      await register(name.trim(), email.trim(), password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell title="Create your account" subtitle="A few details are all it takes to start building better money habits." footerText="Already have an account?" footer="Log in" footerLink="/login">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <div role="alert" className="rounded-xl border border-expense/25 bg-expense/10 px-4 py-3 text-sm text-expense">{error}</div>}
        <label className="block text-sm font-medium" htmlFor="name">Full name
          <input id="name" name="name" type="text" autoComplete="name" required minLength={2} maxLength={60} value={name} onChange={(event) => setName(event.target.value)} className={inputClass} placeholder="Your name" />
        </label>
        <label className="block text-sm font-medium" htmlFor="email">Email address
          <input id="email" name="email" type="email" autoComplete="email" required maxLength={120} value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} placeholder="you@example.com" />
        </label>
        <label className="block text-sm font-medium" htmlFor="password">Password
          <span className="relative block">
            <input id="password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required minLength={8} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} className={`${inputClass} pr-12`} placeholder="At least 8 characters" />
            <button type="button" onClick={() => setShowPassword((visible) => !visible)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-ink" aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </span>
        </label>
        <label className="block text-sm font-medium" htmlFor="confirm">Confirm password
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" required value={confirm} onChange={(event) => setConfirm(event.target.value)} className={inputClass} placeholder="Enter your password again" />
        </label>
        <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="mt-4 text-center text-xs text-muted">By creating an account, your data stays private to you.</p>
    </AuthShell>
  )
}
