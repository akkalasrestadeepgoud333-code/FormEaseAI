import { API_BASE } from './api'

export type UserProfile = {
  id: string
  full_name: string
  email: string
  phone: string
  preferred_language: 'English' | 'Telugu' | 'Hindi'
  created_at: string
  updated_at: string
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  if (!response.ok) {
    const detail = await response.json().catch(() => ({ detail: 'Request failed' }))
    throw new Error(detail.detail ?? 'Request failed')
  }
  return (await response.json()) as T
}

export function getMe(): Promise<UserProfile | null> {
  return request<UserProfile>('/api/auth/me').catch((error: Error) => {
    if (error.message === 'Not authenticated') return null
    throw error
  })
}

export function register(input: {
  full_name: string
  email: string
  password: string
  phone?: string
  preferred_language: string
}): Promise<UserProfile> {
  return request<UserProfile>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function login(input: { email: string; password: string }): Promise<UserProfile> {
  return request<UserProfile>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function logout(): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' })
}

export function updateProfile(input: {
  full_name?: string
  email?: string
  phone?: string
  preferred_language?: string
}): Promise<UserProfile> {
  return request<UserProfile>('/api/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}
