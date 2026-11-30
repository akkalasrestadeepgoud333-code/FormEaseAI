import { API_BASE } from './api'
import { deterministicTurn, startTurn, type TurnResult } from '../../shared/forms/engine'
import { findTemplate } from '../../shared/forms/templates'
import type { Lang, Values } from '../../shared/forms/types'

export type ChatLine = { role: 'user' | 'assistant'; text: string; at: number }

export type GuidedSession = {
  key: string
  values: Values
  current: string | null
  history: ChatLine[]
  done: boolean
  updatedAt: number
}

export type AgentTurn = TurnResult & { model?: string; offline?: boolean }

const SESSION_PREFIX = 'formease_guided_v1:'

export function loadGuidedSession(key: string): GuidedSession | null {
  try {
    const raw = localStorage.getItem(SESSION_PREFIX + key)
    if (!raw) return null
    const session = JSON.parse(raw) as GuidedSession
    return session && typeof session === 'object' && session.values ? session : null
  } catch {
    return null
  }
}

export function saveGuidedSession(session: GuidedSession) {
  try {
    localStorage.setItem(SESSION_PREFIX + session.key, JSON.stringify({ ...session, history: session.history.slice(-40), updatedAt: Date.now() }))
  } catch {
    // storage full or blocked: the form still works for this visit
  }
}

export function clearGuidedSession(key: string) {
  try {
    localStorage.removeItem(SESSION_PREFIX + key)
  } catch {
    return
  }
}

/** The most recently touched unfinished form, for the "continue" banner on the home screen. */
export function latestUnfinishedSession(): GuidedSession | null {
  try {
    let best: GuidedSession | null = null
    for (let i = 0; i < localStorage.length; i += 1) {
      const name = localStorage.key(i)
      if (!name?.startsWith(SESSION_PREFIX)) continue
      const session = loadGuidedSession(name.slice(SESSION_PREFIX.length))
      if (!session || session.done) continue
      if (!Object.keys(session.values).some((k) => !k.startsWith('_') && session.values[k])) continue
      if (!best || session.updatedAt > best.updatedAt) best = session
    }
    return best
  } catch {
    return null
  }
}

/**
 * One turn of the guided form. Uses the cloud agent (AI + rules). If the network or the server
 * fails, the same rule engine runs right here in the browser, so the person is never stuck.
 */
export async function agentTurn(input: {
  key: string
  values: Values
  message: string
  lang: Lang
  current: string | null
  history: ChatLine[]
  start?: boolean
  /** The message came from the microphone (speech-to-text). */
  voice?: boolean
}): Promise<AgentTurn> {
  const template = findTemplate(input.key)
  try {
    const response = await fetch(`${API_BASE}/api/forms/converse`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        form_key: input.key,
        values: input.values,
        message: input.message,
        language: input.lang,
        current_field: input.current,
        history: input.history.slice(-12).map((h) => ({ role: h.role, text: h.text })),
        start: Boolean(input.start),
        voice: Boolean(input.voice),
      }),
      signal: AbortSignal.timeout(20000),
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const data = (await response.json()) as AgentTurn
    if (!data || typeof data.text !== 'string' || typeof data.values !== 'object') throw new Error('Bad reply')
    return data
  } catch {
    const turn = input.start
      ? startTurn(template, input.values, input.lang)
      : deterministicTurn({ template, values: input.values, message: input.message, lang: input.lang, current: input.current, history: input.history, voice: input.voice })
    return { ...turn, model: 'offline-rules', offline: true }
  }
}
