import { useCallback, useEffect, useState, type ReactNode } from 'react'
import * as authApi from './auth'
import type { UserProfile } from './auth'
import { AuthContext } from './authContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    authApi
      .getMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (input: { email: string; password: string }) => {
    const profile = await authApi.login(input)
    setUser(profile)
    return profile
  }, [])

  const register = useCallback(
    async (input: {
      full_name: string
      email: string
      password: string
      phone?: string
      preferred_language: string
    }) => {
      const profile = await authApi.register(input)
      setUser(profile)
      return profile
    },
    [],
  )

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      setUser(null)
    }
  }, [])

  const updateProfile = useCallback(
    async (input: {
      full_name?: string
      email?: string
      phone?: string
      preferred_language?: string
    }) => {
      const profile = await authApi.updateProfile(input)
      setUser(profile)
      return profile
    },
    [],
  )

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  )
}
