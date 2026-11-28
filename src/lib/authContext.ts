import { createContext, useContext } from 'react'
import type { UserProfile } from './auth'

export type AuthContextValue = {
  user: UserProfile | null
  loading: boolean
  login: (input: { email: string; password: string }) => Promise<UserProfile>
  register: (input: {
    full_name: string
    email: string
    password: string
    phone?: string
    preferred_language: string
  }) => Promise<UserProfile>
  logout: () => Promise<void>
  updateProfile: (input: {
    full_name?: string
    email?: string
    phone?: string
    preferred_language?: string
  }) => Promise<UserProfile>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
