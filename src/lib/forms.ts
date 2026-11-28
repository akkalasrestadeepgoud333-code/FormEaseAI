import { API_BASE } from './api'

export type FormField = {
  id: string
  labels: Record<string, string>
  hints?: Record<string, string>
  type: 'text' | 'date' | 'tel' | 'select' | 'mcq' | 'checkbox' | 'true_false' | 'feedback' | 'rating'
  options?: string[]
}

export type FormTemplate = {
  key: string
  title: Record<string, string>
  source_url: string
  fields: FormField[]
  is_generic?: boolean
}

export type MissingField = {
  id: string
  label: string
  question: string
}

export type FormAnalysis = {
  template: FormTemplate
  values: Record<string, string>
  missing: MissingField[]
  ocr_text: string
  ocr_engine: string
  form_engine: string
  source_url: string
}

const PENDING_FORM_KEY = 'formease_pending_form_analysis'
const PENDING_FORM_EVENT = 'formease-pending-form'
let pendingForm: FormAnalysis | null = null

const FORM_START_MARKERS: Record<string, string[]> = {
  'learner-licence': ['learner', 'lern', 'lerrn', 'licence', 'license', 'driving licence', 'driving license', 'లెర్నర్', 'డ్రైవింగ్', 'లైసెన్స్', 'लर्नर', 'ड्राइविंग', 'लाइसेंस'],
  passport: ['passport', 'పాస్\u200cపోర్ట్', 'पासपोर्ट'],
  'aadhaar-update': ['aadhaar', 'uidai', 'ఆధార్', 'आधार'],
  'gst-registration': ['gst', 'జీఎస్టీ', 'जीएसटी'],
}

const FORM_START_VERBS = ['fill', 'complete', 'start', 'begin', 'apply', 'need', 'want', 'నింప', 'భర', 'शुरू', 'आवेदन']

export function detectFormStartKey(text: string): string | null {
  const value = text.toLowerCase()
  if (!FORM_START_VERBS.some((marker) => value.includes(marker))) return null
  for (const [key, markers] of Object.entries(FORM_START_MARKERS)) {
    if (markers.some((marker) => value.includes(marker))) return key
  }
  return null
}

export function savePendingForm(analysis: FormAnalysis) {
  pendingForm = analysis
  try {
    sessionStorage.setItem(PENDING_FORM_KEY, JSON.stringify(analysis))
  } catch {
    return
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<FormAnalysis>(PENDING_FORM_EVENT, { detail: analysis }))
  }
}

export function loadPendingForm(): FormAnalysis | null {
  if (pendingForm) {
    const analysis = pendingForm
    pendingForm = null
    try {
      sessionStorage.removeItem(PENDING_FORM_KEY)
    } catch {
      return analysis
    }
    return analysis
  }
  try {
    const raw = sessionStorage.getItem(PENDING_FORM_KEY)
    if (!raw) return null
    sessionStorage.removeItem(PENDING_FORM_KEY)
    return JSON.parse(raw) as FormAnalysis
  } catch {
    return null
  }
}

export function subscribePendingForm(handler: (analysis: FormAnalysis) => void) {
  if (typeof window === 'undefined') return () => undefined
  const listener = (event: Event) => {
    const analysis = (event as CustomEvent<FormAnalysis>).detail
    if (analysis?.template) handler(analysis)
  }
  window.addEventListener(PENDING_FORM_EVENT, listener)
  return () => window.removeEventListener(PENDING_FORM_EVENT, listener)
}

export type AgentFieldUpdate = {
  field: string
  value: string
  confidence: number
  reason: string
}

export type AgentValidationIssue = {
  field: string
  label: string
  type: string
  message: string
}

export type AgentQuestion = {
  id: string
  label: string
  question: string
  asked_field?: string
}

export type AgentProgress = {
  filled: number
  total: number
  percent: number
}

export type AgentReply = {
  language: string
  intent: string
  text: string
  field_updates: AgentFieldUpdate[]
  values: Record<string, string>
  validation_issues: AgentValidationIssue[]
  question: AgentQuestion | null
  requires_review: boolean
  submitted: boolean
  emotion?: string
  tone?: string
  pace?: number
  progress?: AgentProgress
  model?: string | null
}

export async function getFormTemplates(): Promise<FormTemplate[]> {
  const response = await fetch(`${API_BASE}/api/forms/templates`, { credentials: 'include' })
  if (!response.ok) throw new Error('Could not load form templates')
  const data = (await response.json()) as { templates: FormTemplate[] }
  return data.templates
}

export async function analyzeForm(input: {
  formKey?: string
  language: string
  file?: File | null
  text?: string
}): Promise<FormAnalysis> {
  const body = new FormData()
  body.append('language', input.language)
  if (input.formKey) body.append('form_key', input.formKey)
  if (input.text) body.append('text', input.text)
  if (input.file) body.append('file', input.file)

  const response = await fetch(`${API_BASE}/api/forms/analyze`, { method: 'POST', credentials: 'include', body })
  if (!response.ok) {
    const detail = await response.json().catch(() => ({ detail: 'Form analysis failed' }))
    throw new Error(detail.detail ?? 'Form analysis failed')
  }
  return (await response.json()) as FormAnalysis
}

export async function converseWithForm(input: {
  message: string
  formKey?: string | null
  values?: Record<string, string>
  language: string
  history?: Array<Record<string, unknown>>
  model?: string | null
}): Promise<AgentReply> {
  const response = await fetch(`${API_BASE}/api/forms/converse`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: input.message,
      form_key: input.formKey ?? null,
      values: input.values ?? {},
      language: input.language,
      history: input.history ?? [],
      model: input.model ?? null,
    }),
  })
  if (!response.ok) {
    const detail = await response.json().catch(() => ({ detail: 'Voice agent request failed' }))
    throw new Error(detail.detail ?? 'Voice agent request failed')
  }
  return (await response.json()) as AgentReply
}

export async function downloadFilledPdf(
  formKey: string,
  values: Record<string, string>,
  language: string,
): Promise<void> {
  const response = await fetch(`${API_BASE}/api/forms/pdf`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ form_key: formKey, values, language }),
  })
  if (!response.ok) {
    const detail = await response.json().catch(() => ({ detail: 'PDF creation failed' }))
    throw new Error(detail.detail ?? 'PDF creation failed')
  }

  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${formKey}_filled.pdf`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export async function downloadDocumentPdf(input: {
  title: string
  lines: string[]
  language: string
  filename: string
}): Promise<void> {
  const response = await fetch(`${API_BASE}/api/documents/pdf`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!response.ok) {
    const detail = await response.json().catch(() => ({ detail: 'PDF creation failed' }))
    throw new Error(detail.detail ?? 'PDF creation failed')
  }

  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = input.filename.endsWith('.pdf') ? input.filename : `${input.filename}.pdf`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}
