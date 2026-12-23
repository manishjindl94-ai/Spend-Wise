import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { apiGet } from '../lib/api.js'
import Card from '../components/ui/Card.jsx'
import SummaryCards from '../components/dashboard/SummaryCards.jsx'
import CashflowChart from '../components/dashboard/CashflowChart.jsx'
import CategoryBreakdown from '../components/dashboard/CategoryBreakdown.jsx'
import RecentTransactions from '../components/dashboard/RecentTransactions.jsx'
import BudgetProgress from '../components/dashboard/BudgetProgress.jsx'
import DashboardSignals from '../components/dashboard/DashboardSignals.jsx'
import QuickActions from '../components/dashboard/QuickActions.jsx'

export default function Overview() {
  const { refreshUser } = useAuth()
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  const retry = useCallback(() => {
    setLoading(true)
    setError('')
    setAttempt((value) => value + 1)
  }, [])

  useEffect(() => {
    let current = true
    apiGet('/api/dashboard')
      .then((data) => { if (current) setDashboard(data) })
      .catch(async (err) => {
        if (err.status === 401) {
          const user = await refreshUser()
          if (current && user) setError(err.message)
        } else if (current) {
          setError(err.message)
        }
      })
      .finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [attempt, refreshUser])

  if (loading) {
    return <div className="grid min-h-[50vh] place-items-center text-sm text-muted"><span className="flex items-center gap-3"><span className="size-5 animate-spin rounded-full border-2 border-brand/25 border-t-brand" />Loading your dashboard…</span></div>
  }

  if (error) {
    return <div className="mx-auto grid min-h-[50vh] max-w-lg place-items-center"><Card className="w-full p-7 text-center"><h1 className="font-display text-xl font-semibold">Dashboard unavailable</h1><p role="alert" className="mt-2 text-sm text-muted">{error}</p><button onClick={retry} className="mt-5 btn-primary">Try again</button></Card></div>
  }

  return (
    <div className="financial-visuals space-y-5">
      <SummaryCards summary={dashboard.summary} trend={dashboard.trend} />
      <QuickActions />
      <div className="dashboard-charts grid items-stretch gap-4 lg:grid-cols-2 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-3"><CategoryBreakdown byCategory={dashboard.byCategory} month={dashboard.summary.month} year={dashboard.summary.year} /></div>
        <div className="min-w-0 xl:col-span-6"><CashflowChart trend={dashboard.trend} /></div>
        <div className="min-w-0 lg:col-span-2 xl:col-span-3"><RecentTransactions recent={dashboard.recent} transactions={dashboard.recentTransactions} compact /></div>
      </div>
      <BudgetProgress summary={dashboard.summary} />
      <DashboardSignals alerts={dashboard.categoryBudgetAlerts} upcoming={dashboard.upcomingRecurring} />
    </div>
  )
}
