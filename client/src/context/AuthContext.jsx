import { useCallback, useEffect, useMemo, useState } from 'react'
import { authApi } from '../services/authApi'
import AuthContext from './authContext'
import {
  clearStoredToken,
  getStoredToken,
  setUnauthorizedHandler,
  storeToken,
} from '../services/apiClient'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()))
  const [restoreError, setRestoreError] = useState(false)

  const clearSession = useCallback(() => {
    clearStoredToken()
    setUser(null)
    setLoading(false)
    setRestoreError(false)
  }, [])

  const restoreSession = useCallback(async () => {
    if (!getStoredToken()) {
      return
    }

    try {
      setUser(await authApi.me())
      setRestoreError(false)
    } catch (error) {
      if (error.response?.status === 401 || !getStoredToken()) {
        clearSession()
      } else {
        setUser(null)
        setRestoreError(true)
      }
    } finally {
      setLoading(false)
    }
  }, [clearSession])

  const retryRestore = useCallback(() => {
    if (!getStoredToken()) {
      clearSession()
      return Promise.resolve()
    }

    setLoading(true)
    setRestoreError(false)
    return restoreSession()
  }, [clearSession, restoreSession])

  useEffect(() => {
    setUnauthorizedHandler(clearSession)
    void Promise.resolve().then(() => restoreSession())

    return () => setUnauthorizedHandler(undefined)
  }, [clearSession, restoreSession])

  const establishSession = useCallback((result) => {
    storeToken(result.accessToken)
    setUser(result.user)
    setRestoreError(false)
    return result.user
  }, [])

  const login = useCallback(async (credentials) => (
    establishSession(await authApi.login(credentials))
  ), [establishSession])

  const register = useCallback(async (account) => (
    establishSession(await authApi.register(account))
  ), [establishSession])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      clearSession()
    }
  }, [clearSession])

  const value = useMemo(() => ({
    user,
    loading,
    restoreError,
    retryRestore,
    login,
    register,
    logout,
    clearSession,
  }), [user, loading, restoreError, retryRestore, login, register, logout, clearSession])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
