import { createContext, useContext } from 'react'
import type { AssistantReply, Language } from './assistant'
import type { AgentFieldUpdate, AgentProgress, AgentValidationIssue, FormTemplate } from './forms'

export type AgentPhase = 'idle' | 'listening' | 'processing' | 'speaking' | 'error'

export type AgentMessage = {
  id: string
  role: 'user' | 'assistant'
  text: string
  language: Language
  reply?: AssistantReply
  intent?: string
  askedField?: string
  validationIssues?: AgentValidationIssue[]
  emotion?: string
}

export type AgentFormBridge = {
  key: string | null
  template: FormTemplate | null
  values: Record<string, string>
  applyUpdates: (updates: AgentFieldUpdate[]) => void
}

export type AgentFormSnapshot = {
  key: string | null
  template: FormTemplate | null
  values: Record<string, string>
}

export type PersistedSession = {
  messages: AgentMessage[]
  form: AgentFormSnapshot | null
  reviewRequested: boolean
  confirmed: boolean
}

export type AgentContextValue = {
  messages: AgentMessage[]
  phase: AgentPhase
  notice: string
  form: AgentFormSnapshot | null
  reviewRequested: boolean
  confirmed: boolean
  emotion: string
  progress: AgentProgress
  model: string | null
  availableModels: string[]
  connected: boolean
  speechRate: number
  setModel: (model: string | null) => void
  setSpeechRate: (rate: number) => void
  explainField: () => void
  repeatLast: () => void
  sendMessage: (text: string, options?: { speak?: boolean }) => Promise<void>
  toggleListening: () => void
  interrupt: () => void
  speakText: (text: string, rateMultiplier?: number) => void
  registerForm: (bridge: AgentFormBridge) => void
  clearForm: () => void
  requestReview: () => void
  confirmReview: () => void
  invalidateReview: () => void
  resetConversation: () => void
}

export const STORAGE_KEY = 'formease_agent_session_v1'

const EMPTY_SESSION: PersistedSession = {
  messages: [],
  form: null,
  reviewRequested: false,
  confirmed: false,
}

export function loadSession(): PersistedSession {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return EMPTY_SESSION
    const parsed = JSON.parse(raw) as Partial<PersistedSession>
    return {
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      form: parsed.form ?? null,
      reviewRequested: Boolean(parsed.reviewRequested),
      confirmed: Boolean(parsed.confirmed),
    }
  } catch {
    return EMPTY_SESSION
  }
}

export function assistantReplyText(reply: AssistantReply) {
  return [
    reply.intro,
    ...reply.sections.flatMap((section) => [section.title, ...section.items]),
    reply.note,
  ]
    .filter(Boolean)
    .join('. ')
}

export const AgentContext = createContext<AgentContextValue | null>(null)

export function useAgent() {
  const context = useContext(AgentContext)
  if (!context) throw new Error('useAgent must be used inside AgentProvider')
  return context
}
