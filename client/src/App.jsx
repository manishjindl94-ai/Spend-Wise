import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import AppLayout from './layouts/AppLayout.jsx'
const Overview = lazy(() => import('./pages/Overview.jsx'))
const Transactions = lazy(() => import('./pages/Transactions.jsx'))
const Income = lazy(() => import('./pages/Income.jsx'))
const Recurring = lazy(() => import('./pages/Recurring.jsx'))
const Budgets = lazy(() => import('./pages/Budgets.jsx'))
const SavingsGoals = lazy(() => import('./pages/SavingsGoals.jsx'))
const Analytics = lazy(() => import('./pages/Analytics.jsx'))
const Reports = lazy(() => import('./pages/Reports.jsx'))
const Settings = lazy(() => import('./pages/Settings.jsx'))
const NotFound = lazy(() => import('./pages/NotFound.jsx'))
const Login = lazy(() => import('./pages/Login.jsx'))
const Register = lazy(() => import('./pages/Register.jsx'))
import RequireAuth from './components/auth/RequireAuth.jsx'

export default function App() {
  return (
    <Suspense fallback={<div className="grid min-h-screen place-items-center text-sm text-muted">Loading SpendWise…</div>}><Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<Overview />} />
          <Route path="transactions" element={<Transactions />} />
          <Route path="income" element={<Income />} />
          <Route path="recurring" element={<Recurring />} />
          <Route path="budgets" element={<Budgets />} />
          <Route path="goals" element={<SavingsGoals />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="reports" element={<Reports />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes></Suspense>
  )
}
