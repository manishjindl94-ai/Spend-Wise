/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { logoutWithConfirmation } from '../lib/authSession.js'

const AuthContext = createContext(null)

async function request(url, body) {
  let response
  try {
    response = await fetch(url, {
      method: body ? 'POST' : 'GET',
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
    const error = new Error(data.error || 'Something went wrong. Please try again.')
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
      setUser(result.user)
      return result.user
    } catch (error) {
      setUser(null)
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
    setUser(result.user)
    setSessionError('')
    return result.user
  }, [])

  const register = useCallback(async (name, email, password) => {
    const result = await request('/api/auth/register', { name, email, password })
    setUser(result.user)
    setSessionError('')
    return result.user
  }, [])

  const logout = useCallback(async () => {
    await logoutWithConfirmation(request, () => {
      setUser(null)
      setSessionError('')
    })
  }, [])

  const value = useMemo(() => ({ user, loading, sessionError, login, register, logout, refreshUser }),
    [user, loading, sessionError, login, register, logout, refreshUser])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
