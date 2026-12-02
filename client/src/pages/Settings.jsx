import { Moon, Sun } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader.jsx'
import Card, { CardHeader } from '../components/ui/Card.jsx'
import { useTheme } from '../context/ThemeContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { CURRENCY } from '../lib/format.js'

export default function Settings() {
  const { theme, setTheme } = useTheme()
  const { user } = useAuth()

  return (
    <>
      <PageHeader title="Settings" subtitle="Appearance, alerts and account" />
      <div className="grid max-w-3xl gap-6">
        <Card className="p-5">
          <CardHeader title="Appearance" subtitle="Your choice is remembered on this device" />
          <div className="grid grid-cols-2 gap-3">
            {[['dark', 'Dark', Moon], ['light', 'Light', Sun]].map(([id, label, Icon]) => (
              <button key={id} onClick={() => setTheme(id)} aria-pressed={theme === id} className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${theme === id ? 'border-brand bg-brand/10 text-brand' : 'border-line text-muted hover:text-ink'}`}>
                <Icon size={18} /> {label}
              </button>
            ))}
          </div>
        </Card>
        <Card delay={60} className="p-5">
          <CardHeader title="Notifications" subtitle="Notification preferences are not available yet" />
          <p className="text-sm text-muted">Budget warnings are shown on the dashboard. Email or weekly notifications are not configured.</p>
        </Card>
        <Card delay={120} className="p-5">
          <CardHeader title="Account" />
          <dl className="divide-y divide-line text-sm">
            {[['Name', user?.name || '—'], ['Email', user?.email || '—'], ['Display currency · fixed', CURRENCY]].map(([k, v]) => (
              <div key={k} className="flex justify-between py-3"><dt className="text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>
            ))}
          </dl>
        </Card>
      </div>
    </>
  )
}
