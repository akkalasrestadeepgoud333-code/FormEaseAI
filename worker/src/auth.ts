import { getCookie, sessionCookie } from './http'
import type { Env, UserRecord } from './types'

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}

async function digest(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value)
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return bytesToBase64(new Uint8Array(hash))
}

export async function hashPassword(password: string): Promise<{ salt: string; hash: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    key,
    256,
  )
  return { salt: bytesToBase64(salt), hash: bytesToBase64(new Uint8Array(bits)) }
}

export async function verifyPassword(password: string, salt: string, expected: string): Promise<boolean> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: base64ToBytes(salt), iterations: 100000, hash: 'SHA-256' },
    key,
    256,
  )
  return bytesToBase64(new Uint8Array(bits)) === expected
}

export async function createSession(env: Env, userId: string): Promise<string> {
  const token = crypto.randomUUID() + crypto.randomUUID().replaceAll('-', '')
  const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(await digest(token), userId, expiresAt)
    .run()
  return token
}

export function sessionHeader(token: string, request: Request): string {
  return sessionCookie(token, 60 * 60 * 24 * 7, new URL(request.url).protocol === 'https:')
}

export function guestUser(language = 'English'): UserRecord {
  const timestamp = new Date().toISOString()
  return {
    id: 'guest',
    full_name: 'Guest',
    email: '',
    phone: '',
    preferred_language: language || 'English',
    created_at: timestamp,
    updated_at: timestamp,
  }
}

export async function currentUser(env: Env, request: Request): Promise<UserRecord | null> {
  const token = getCookie(request, 'formease_session')
  if (!token) return null
  const tokenHash = await digest(token)
  const row = await env.DB.prepare(
    'SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token_hash = ? AND sessions.expires_at > ?',
  )
    .bind(tokenHash, Date.now())
    .first()
  if (!row) return null
  return {
    id: String(row.id),
    full_name: String(row.full_name),
    email: String(row.email),
    phone: String(row.phone ?? ''),
    preferred_language: String(row.preferred_language ?? 'English'),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  }
}

export async function requireUser(env: Env, request: Request): Promise<UserRecord> {
  const user = await currentUser(env, request)
  if (!user) throw new Error('Not authenticated')
  return user
}

export function publicUser(user: UserRecord): UserRecord {
  return {
    id: user.id,
    full_name: user.full_name,
    email: user.email,
    phone: user.phone,
    preferred_language: user.preferred_language,
    created_at: user.created_at,
    updated_at: user.updated_at,
  }
}
