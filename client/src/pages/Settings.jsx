import { useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader.jsx'
import Card, { CardHeader } from '../components/ui/Card.jsx'
import { useTheme } from '../context/ThemeContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { SUPPORTED_CURRENCIES } from '../lib/format.js'
import { useDialogFocusTrap } from '../lib/useDialogFocusTrap.js'

const CURRENCY_LABELS = {
  USD: 'USD ($)',
  INR: 'INR (₹)',
  EUR: 'EUR (€)',
  GBP: 'GBP (£)',
  AED: 'AED',
  JPY: 'JPY (¥)',
  CAD: 'CAD',
  AUD: 'AUD',
}
const CURRENCY_WARNING = 'Changing your application currency changes how existing amounts are labelled. It does not convert their numerical values.'

export default function Settings() {
  const { theme, setTheme } = useTheme()
  const { user, updatePreferredCurrency } = useAuth()
  const [pendingCurrency, setPendingCurrency] = useState(null)
  const [currencySaving, setCurrencySaving] = useState(false)
  const [currencyError, setCurrencyError] = useState('')
  const [currencyNotice, setCurrencyNotice] = useState('')

  const dialogRef = useDialogFocusTrap(Boolean(pendingCurrency), () => {
    if (!currencySaving) setPendingCurrency(null)
  })

  function changeCurrency(event) {
    const nextCurrency = event.target.value
    if (nextCurrency === (user?.preferredCurrency || 'USD')) return
    setCurrencyError('')
    setCurrencyNotice('')
    setPendingCurrency(nextCurrency)
  }

  async function confirmCurrency() {
    if (!pendingCurrency || currencySaving) return
    setCurrencySaving(true)
    try {
      await updatePreferredCurrency(pendingCurrency)
      setCurrencyNotice('Application currency updated.')
      setPendingCurrency(null)
    } catch (error) {
      setCurrencyError(error.message)
      setPendingCurrency(null)
    } finally {
      setCurrencySaving(false)
    }
  }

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
            {[['Name', user?.name || '—'], ['Email', user?.email || '—']].map(([k, v]) => (
              <div key={k} className="flex justify-between py-3"><dt className="text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>
            ))}
            <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <dt className="text-muted">Application currency</dt>
                <dd className="mt-1 text-xs text-muted">Changes how existing amounts are labelled; values are not converted.</dd>
              </div>
              <select
                aria-label="Application currency"
                value={pendingCurrency || user?.preferredCurrency || 'USD'}
                onChange={changeCurrency}
                disabled={currencySaving}
                className="field-control mt-1.5 w-full sm:mt-0 sm:w-44"
              >
                {SUPPORTED_CURRENCIES.map((currency) => <option key={currency} value={currency}>{CURRENCY_LABELS[currency]}</option>)}
              </select>
            </div>
          </dl>
          {currencySaving && <p className="mt-2 text-sm text-muted" role="status">Saving currency…</p>}
          {currencyError && <p className="feedback-error mt-3" role="alert">{currencyError}</p>}
          {currencyNotice && <p className="feedback-success mt-3" role="status">{currencyNotice}</p>}
        </Card>
      </div>
      {pendingCurrency && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-[2px]">
          <section ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="currency-dialog-title" aria-describedby="currency-dialog-description" className="rise w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-[var(--shadow)]">
            <h2 id="currency-dialog-title" className="font-display text-xl font-semibold">Change currency to {pendingCurrency}?</h2>
            <p id="currency-dialog-description" className="mt-2 text-sm text-muted">{CURRENCY_WARNING}</p>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" disabled={currencySaving} onClick={() => setPendingCurrency(null)} className="btn-secondary">Cancel</button>
              <button type="button" disabled={currencySaving} onClick={confirmCurrency} className="btn-primary">{currencySaving ? 'Saving…' : 'Confirm change'}</button>
            </div>
          </section>
        </div>
      )}
    </>
  )
}
