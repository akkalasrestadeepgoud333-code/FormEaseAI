const API_BASE_KEY = 'formease_api_base'

function normalize(value: string) {
  const trimmed = value.trim().replace(/\/+$/, '')
  if (!trimmed) return ''
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`
  const parsed = new URL(withScheme)
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Use an http:// or https:// address.')
  }
  return parsed.toString().replace(/\/+$/, '')
}

function environmentBase() {
  return (import.meta as ImportMeta & { env?: Record<string, string> }).env?.VITE_API_URL ?? ''
}

function storedBase() {
  try {
    return localStorage.getItem(API_BASE_KEY) ?? ''
  } catch {
    return ''
  }
}

export const API_BASE = normalize(storedBase() || environmentBase() || '')

export function getApiBase() {
  return API_BASE
}

export function normalizeApiBase(value: string) {
  return normalize(value)
}

export function setApiBase(value: string) {
  const normalized = normalize(value)
  localStorage.setItem(API_BASE_KEY, normalized)
  window.location.reload()
}

export function clearApiBase() {
  localStorage.removeItem(API_BASE_KEY)
  window.location.reload()
}
