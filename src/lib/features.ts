import { API_BASE } from './api'
import type { Language } from './assistant'

export type SourceItem = {
  title: string
  url: string
  last_checked: string
  excerpt: string
}

export type JourneyPhase = {
  key: string
  title: string
  items: string[]
}

export type JourneyPlan = {
  language: Language
  title: string
  detected_application: string
  phases: JourneyPhase[]
  sources: SourceItem[]
  refusal_receipt: string | null
  disclaimer: string
}

export type SourceTruth = {
  language: Language
  verified: boolean
  sources: SourceItem[]
  refusal_receipt: string | null
  note: string
}

export type DocketDocument = {
  label: string
  text: string
}

export type DocketFinding = {
  severity: 'high' | 'medium' | 'low'
  field: string
  label: string
  message: string
  action: string
}

export type DocketResult = {
  language: Language
  form_key: string
  title: string
  source_url: string
  draft_id: string
  checked_fields: number
  document_count: number
  findings: DocketFinding[]
  actions: string[]
  risk: string
  disclaimer: string
}

export type FactRecord = {
  key: string
  value: string
  language: Language
  updated_at: string
}

export type CaseRecord = {
  id: string
  message: string
  language: Language
  plan: JourneyPlan
  created_at: string
}

export type JargonResult = {
  language: Language
  matches: { term: string; meaning: string }[]
  note: string
}

export type GrievanceDraft = {
  language: Language
  application: string
  draft: string
  channels: string[]
  disclaimer: string
  submitted: boolean
}

export type GrievanceRecord = {
  id: string
  language: Language
  application: string
  issue: string
  draft: string
  channel: string
  created_at: string
}

export type StatusRecord = {
  id: string
  application: string
  reference: string
  stage: string
  submitted_at: string
  expected_days: number
  elapsed_days: number
  language: Language
  status: string
  stuck: boolean
  notes: string
}

export type DeadlineRecord = {
  id: string
  title: string
  due_date: string
  source_url: string
  notes: string
  language: Language
  days_left: number
  status: string
}

export type CounterScript = {
  language: Language
  script: string
  checklist: string[]
  disclaimer: string
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body && typeof options.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })
  if (!response.ok) {
    const detail = await response.json().catch(() => ({ detail: 'Request failed' }))
    throw new Error(detail.detail ?? 'Request failed')
  }
  return (await response.json()) as T
}

function jsonBody(value: unknown): string {
  return JSON.stringify(value)
}

async function download(path: string, body: unknown, filename: string): Promise<void> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: jsonBody(body),
  })
  if (!response.ok) {
    const detail = await response.json().catch(() => ({ detail: 'Download failed' }))
    throw new Error(detail.detail ?? 'Download failed')
  }
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export function buildJourney(message: string, language: Language): Promise<JourneyPlan> {
  return request<JourneyPlan>('/api/features/journey', {
    method: 'POST',
    body: jsonBody({ message, language }),
  })
}

export function checkSources(message: string, language: Language): Promise<SourceTruth> {
  return request<SourceTruth>('/api/features/source-truth', {
    method: 'POST',
    body: jsonBody({ message, language }),
  })
}

export function checkDocket(input: {
  form_key: string
  values: Record<string, string>
  documents: DocketDocument[]
  language: Language
}): Promise<DocketResult> {
  return request<DocketResult>('/api/features/docket/check', {
    method: 'POST',
    body: jsonBody(input),
  })
}

export function downloadDocket(input: {
  form_key: string
  values: Record<string, string>
  documents: DocketDocument[]
  language: Language
  mode: 'docket' | 'counter'
  counter_script?: string
  checklist?: string[]
}): Promise<void> {
  return download('/api/features/docket/pdf', input, `${input.form_key}_${input.mode}.pdf`)
}

export function decodeJargon(text: string, language: Language): Promise<JargonResult> {
  return request<JargonResult>('/api/features/jargon/decode', {
    method: 'POST',
    body: jsonBody({ text, language }),
  })
}

export function draftGrievance(issue: string, application: string, language: Language): Promise<GrievanceDraft> {
  return request<GrievanceDraft>('/api/features/grievance/draft', {
    method: 'POST',
    body: jsonBody({ issue, application, language }),
  })
}

export function buildCounterScript(need: string, application: string, language: Language): Promise<CounterScript> {
  return request<CounterScript>('/api/features/counter-script', {
    method: 'POST',
    body: jsonBody({ need, application, language }),
  })
}

export function getFacts(): Promise<{ facts: FactRecord[] }> {
  return request('/api/features/facts')
}

export function saveFact(input: { key: string; value: string; language: Language; consent: boolean }): Promise<FactRecord> {
  return request('/api/features/facts', { method: 'POST', body: jsonBody(input) })
}

export function deleteFact(key: string): Promise<{ ok: boolean }> {
  return request(`/api/features/facts/${encodeURIComponent(key)}`, { method: 'DELETE' })
}

export function saveCase(message: string, language: Language): Promise<Omit<CaseRecord, 'plan'>> {
  return request('/api/features/cases', { method: 'POST', body: jsonBody({ message, language }) })
}

export function getCases(): Promise<{ cases: CaseRecord[] }> {
  return request('/api/features/cases')
}

export function getStatuses(): Promise<{ statuses: StatusRecord[] }> {
  return request('/api/features/statuses')
}

export function saveStatus(input: {
  application: string
  reference: string
  stage: string
  submitted_at: string
  expected_days: number
  notes: string
  language: Language
}): Promise<StatusRecord> {
  return request('/api/features/statuses', { method: 'POST', body: jsonBody(input) })
}

export function updateStatus(id: string, input: { stage?: string; notes?: string; expected_days?: number }): Promise<StatusRecord> {
  return request(`/api/features/statuses/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: jsonBody(input),
  })
}

export function getDeadlines(): Promise<{ deadlines: DeadlineRecord[] }> {
  return request('/api/features/deadlines')
}

export function saveDeadline(input: {
  title: string
  due_date: string
  source_url: string
  notes: string
  language: Language
}): Promise<DeadlineRecord> {
  return request('/api/features/deadlines', { method: 'POST', body: jsonBody(input) })
}

export function deleteDeadline(id: string): Promise<{ ok: boolean }> {
  return request(`/api/features/deadlines/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function saveGrievance(input: {
  issue: string
  application: string
  language: Language
  channel: string
}): Promise<{ id: string; created_at: string }> {
  return request('/api/features/grievances', { method: 'POST', body: jsonBody(input) })
}

export function getGrievances(): Promise<{ grievances: GrievanceRecord[] }> {
  return request('/api/features/grievances')
}

export function exportUserData(): Promise<Record<string, unknown>> {
  return request('/api/features/export')
}

export const FACT_KEY_LABELS: Record<string, string> = {
  full_name: 'Full name',
  date_of_birth: 'Date of birth',
  address: 'Address',
  mobile: 'Mobile number',
  aadhaar_number: 'Aadhaar number',
  pan: 'PAN',
  father_name: 'Father name',
  business_name: 'Business name',
}

export const FACT_TO_FORM_FIELD: Record<string, string> = {
  full_name: 'full_name',
  date_of_birth: 'date_of_birth',
  address: 'address',
  mobile: 'mobile',
  aadhaar_number: 'aadhaar_number',
  legal_name: 'legal_name',
  pan: 'pan',
  business_name: 'legal_name',
}
