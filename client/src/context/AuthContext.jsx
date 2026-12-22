/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { logoutWithConfirmation } from '../lib/authSession.js'
import { setCurrency, SUPPORTED_CURRENCIES } from '../lib/format.js'

const AuthContext = createContext(null)

async function request(url, body, method = body ? 'POST' : 'GET') {
  let response
  try {
    response = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      credentials: 'same-origin',
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('Unable to connect. Check your connection and try again.')
  }

  let data = {}
  try { data = await response.json() } catch { /* The server may return an empty response. */ }
  if (!response.ok) {
    let message = data.error || 'Something went wrong. Please try again.'
    if (url === '/api/settings' && response.status === 404 && (!data.error || /^not found[.!]?$/i.test(data.error))) {
      message = 'The currency settings endpoint is unavailable. Restart the SpendWise backend and try again.'
    } else if (url === '/api/settings' && response.status === 401) {
      message = 'Your session has expired. Log in again to change your currency.'
    }
    const error = new Error(message)
    error.status = response.status
    throw error
  }
  return data
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')

  const refreshUser = useCallback(async () => {
    setLoading(true)
    setSessionError('')
    try {
      const result = await request('/api/auth/me')
      const authenticatedUser = { ...result.user, preferredCurrency: result.user.preferredCurrency || 'USD' }
      setCurrency(authenticatedUser.preferredCurrency)
      setUser(authenticatedUser)
      return authenticatedUser
    } catch (error) {
      setUser(null)
      setCurrency('USD')
      if (error.status !== 401) setSessionError(error.message)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(refreshUser, 0)
    return () => window.clearTimeout(timer)
  }, [refreshUser])

  const login = useCallback(async (email, password) => {
    const result = await request('/api/auth/login', { email, password })
    const authenticatedUser = { ...result.user, preferredCurrency: result.user.preferredCurrency || 'USD' }
    setCurrency(authenticatedUser.preferredCurrency)
    setUser(authenticatedUser)
    setSessionError('')
    return authenticatedUser
  }, [])

  const register = useCallback(async (name, email, password) => {
    const result = await request('/api/auth/register', { name, email, password })
    const authenticatedUser = { ...result.user, preferredCurrency: result.user.preferredCurrency || 'USD' }
    setCurrency(authenticatedUser.preferredCurrency)
    setUser(authenticatedUser)
    setSessionError('')
    return authenticatedUser
  }, [])

  const updatePreferredCurrency = useCallback(async (preferredCurrency) => {
    const result = await request('/api/settings', { preferredCurrency }, 'PUT')
    if (!SUPPORTED_CURRENCIES.includes(result.preferredCurrency)) throw new Error('The server did not confirm the currency change. Please refresh and try again.')
    setCurrency(result.preferredCurrency)
    setUser((current) => current ? { ...current, preferredCurrency: result.preferredCurrency } : current)
    return result.preferredCurrency
  }, [])

  const logout = useCallback(async () => {
    await logoutWithConfirmation(request, () => {
      setUser(null)
      setCurrency('USD')
      setSessionError('')
    })
  }, [])

  const value = useMemo(() => ({ user, loading, sessionError, login, register, updatePreferredCurrency, logout, refreshUser }),
    [user, loading, sessionError, login, register, updatePreferredCurrency, logout, refreshUser])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
