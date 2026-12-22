import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, CircleCheck, Wallet, TriangleAlert } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader.jsx'
import Card from '../components/ui/Card.jsx'
import ProgressBar from '../components/ui/ProgressBar.jsx'
import AmountInput from '../components/ui/AmountInput.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { apiGet, apiRequest } from '../lib/api.js'
import { currencySymbol, money } from '../lib/format.js'
import { budgetPercent } from '../lib/budgetFormat.js'
import CategoryBudgetsPanel from '../components/dashboard/CategoryBudgetsPanel.jsx'

const INPUT = 'field-control mt-1.5'
const STATUS = {
  none: { label: 'No budget set', tone: 'text-muted bg-surface2', icon: CalendarDays },
  ok: { label: 'On track', tone: 'text-income bg-income/12', icon: CircleCheck },
  warning: { label: 'Near limit', tone: 'text-warn bg-warn/15', icon: TriangleAlert },
  exceeded: { label: 'Over budget', tone: 'text-expense bg-expense/12', icon: TriangleAlert },
}

export default function Budgets() {
  const { refreshUser } = useAuth()
  const [summary, setSummary] = useState(null)
  const [amount, setAmount] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')
  const [saving, setSaving] = useState(false)
  const [attempt, setAttempt] = useState(0)

  const loadBudget = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true)
    try {
      const result = await apiGet('/api/budget')
      setSummary(result.budget)
      setAmount(String(result.budget.budget))
      setLoadError('')
      return true
    } catch (error) {
      if (error.status === 401) {
        const user = await refreshUser()
        if (user) setLoadError(error.message)
      } else {
        setLoadError(quiet ? `Budget was updated, but the latest summary could not be loaded. ${error.message}` : error.message)
      }
      return false
    } finally {
      if (!quiet) setLoading(false)
    }
  }, [refreshUser])

  useEffect(() => {
    const timer = window.setTimeout(() => loadBudget(), 0)
    return () => window.clearTimeout(timer)
  }, [attempt, loadBudget])

  async function saveBudget(event) {
    event.preventDefault()
    setFormError('')
    setSuccess('')
    const value = Number(amount)
    if (amount.trim() === '' || !Number.isFinite(value) || value < 0 || value > 1e9) {
      setFormError('Enter a budget between 0 and 1,000,000,000.')
      return
    }

    setSaving(true)
    try {
      await apiRequest('/api/budget', {
        method: 'PUT',
        body: { month: summary.month, year: summary.year, amount: value },
      })
      setSuccess('Monthly budget updated.')
      await loadBudget(true)
    } catch (error) {
      if (error.status === 401) await refreshUser()
      else setFormError(error.message)
    } finally {
      setSaving(false)
    }
  }

  function retry() {
    setLoading(true)
    setLoadError('')
    setAttempt((value) => value + 1)
  }

  if (loading) {
    return <div className="grid min-h-[50vh] place-items-center text-sm text-muted"><span className="flex items-center gap-3"><span className="size-5 animate-spin rounded-full border-2 border-brand/25 border-t-brand" />Loading your budget…</span></div>
  }

  if (!summary) {
    return <div className="mx-auto grid min-h-[50vh] max-w-lg place-items-center"><Card className="w-full p-7 text-center"><h1 className="font-display text-xl font-semibold">Budget unavailable</h1><p role="alert" className="mt-2 text-sm text-muted">{loadError}</p><button onClick={retry} className="mt-5 btn-primary">Try again</button></Card></div>
  }

  const status = STATUS[summary.status] || STATUS.none
  const StatusIcon = status.icon
  const monthLabel = new Date(summary.year, summary.month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const safeBudget = Number.isFinite(Number(summary.budget)) ? Number(summary.budget) : 0
  const safeSpent = Number.isFinite(Number(summary.spent)) ? Number(summary.spent) : 0
  const safeRemaining = Number.isFinite(Number(summary.remaining)) ? Number(summary.remaining) : Math.round((safeBudget - safeSpent) * 100) / 100
  const safePercent = Number.isFinite(Number(summary.percent)) ? Number(summary.percent) : safeBudget > 0 ? Math.round((safeSpent / safeBudget) * 1000) / 10 : 0
  const hasBudget = safeBudget > 0
  const now = new Date()
  const currentMonth = summary.year === now.getFullYear() && summary.month === now.getMonth() + 1
  const daysLeft = currentMonth ? new Date(summary.year, summary.month, 0).getDate() - now.getDate() + 1 : null

  return (
    <>
      <PageHeader title="Budgets" subtitle={`Monthly spending plan · ${monthLabel}`} />
      {loadError && <div role="alert" className="mb-4 rounded-xl border border-expense/25 bg-expense/10 px-4 py-3 text-sm text-expense">{loadError}</div>}
      <Card variant="amber" className="mb-6 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-muted">Monthly spending</p>
            <p className="mt-1 font-display text-3xl font-semibold tracking-tight">{money(safeSpent)} <span className="text-base font-medium text-muted">{hasBudget ? `of ${money(safeBudget)}` : 'spent this month'}</span></p>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${status.tone}`}><StatusIcon size={16} />{status.label}</span>
        </div>
        {hasBudget ? <>
          <div className="mt-5"><ProgressBar formatValue={budgetPercent} value={safePercent} tone={summary.status === 'exceeded' ? 'over' : summary.status === 'warning' ? 'warn' : 'ok'} label="Monthly budget used" /></div>
          <div className="mt-2 flex justify-between text-[13px] text-muted"><span>{budgetPercent(safePercent)} used</span><span>{summary.count} {summary.count === 1 ? 'expense' : 'expenses'} this month</span></div>
        </> : <p className="mt-4 rounded-xl bg-surface2 px-4 py-3 text-sm text-muted">Set a monthly budget to track your remaining amount and usage.</p>}

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-surface2 p-4"><p className="text-[13px] text-muted">Budget</p><p className="mt-1 font-display text-xl font-semibold">{hasBudget ? money(safeBudget) : 'Not set'}</p></div>
          <div className="rounded-xl bg-surface2 p-4"><p className="text-[13px] text-muted">{safeRemaining < 0 && hasBudget ? 'Overspent' : 'Remaining'}</p><p className={`mt-1 font-display text-xl font-semibold ${safeRemaining < 0 && hasBudget ? 'text-expense' : ''}`}>{hasBudget ? (safeRemaining < 0 ? `${money(Math.abs(safeRemaining))} overspent` : money(safeRemaining)) : '—'}</p></div>
          <div className="rounded-xl bg-surface2 p-4"><p className="text-[13px] text-muted">{daysLeft ? 'Days left · including today' : 'Expense count'}</p><p className="mt-1 font-display text-xl font-semibold">{daysLeft || summary.count}</p></div>
        </div>
      </Card>

      <Card variant="purple" delay={80} className="p-5 sm:p-6">
        <div className="mb-5 flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/12 text-brand"><Wallet size={20} /></span>
          <div><h2 className="font-display text-[16px] font-semibold">{hasBudget ? 'Update monthly budget' : 'Set a monthly budget'}</h2><p className="mt-0.5 text-sm text-muted">This limit applies to your expenses for {monthLabel}.</p></div>
        </div>
        <form onSubmit={saveBudget} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="block flex-1 text-sm font-medium">Budget amount <span className="text-muted">({currencySymbol()})</span>
            <AmountInput name="amount" min="0" max="1000000000" step="0.01" required value={amount} onChange={(event) => { setAmount(event.target.value); setFormError(''); setSuccess('') }} className={INPUT} placeholder="0.00" />
          </label>
          <button type="submit" disabled={saving} className="btn-primary disabled:cursor-wait disabled:opacity-60">{saving ? 'Saving…' : 'Save budget'}</button>
        </form>
        {amount.trim() !== '' && Number.isFinite(Number(amount)) && Number(amount) >= 0 && <p className="mt-2 text-xs text-muted">Amount preview · {money(Number(amount))}</p>}
        {formError && <p role="alert" className="mt-3 rounded-xl border border-expense/25 bg-expense/10 px-4 py-3 text-sm text-expense">{formError}</p>}
        {success && <p role="status" className="mt-3 rounded-xl border border-income/25 bg-income/10 px-4 py-3 text-sm text-income">{success}</p>}
      </Card>
      <CategoryBudgetsPanel month={summary.month} year={summary.year} />
    </>
  )
}
