import { API_BASE } from './api'
import type { Language } from './assistant'
import { recognizeImage } from './ocr'

export type DraftState = 'editing' | 'saving' | 'draft saved' | 'incomplete' | 'ready' | 'submitted'

export type DraftRecord = {
  id: string
  title: string
  form_key: string
  values: Record<string, string>
  state: DraftState
  language: Language
  created_at: string
  updated_at: string
  duplicate_guard: boolean
}

export type OcrItem = {
  field: string
  label: string
  raw_value: string
  value: string
  confidence: number
  needs_review: boolean
  source_line: string
  status: string
}

export type OcrReviewResult = {
  language: Language
  form_key: string
  title: string
  items: OcrItem[]
  needs_review_count: number
  disclaimer: string
}

export type SavedOcrReview = {
  id: string
  draft_id: string
  field: string
  raw_value: string
  corrected_value: string
  confidence: number
  status: string
  created_at: string
}

export type AliasVariant = {
  id?: string
  fact_key: string
  label: string
  value: string
  locale?: string
  language?: Language
  created_at?: string
}

export type HandoffPacket = {
  id: string
  application: string
  redacted: boolean
  packet: string
  auto_sent: boolean
  created_at?: string
  content?: string
}

export type ErrorDecode = {
  language: Language
  error_text: string
  matches: {
    cause: string
    next_action: string
    confidence: 'high' | 'medium' | 'low'
    auto_retry_allowed: boolean
  }[]
  disclaimer: string
}

export type ReceiptRecord = {
  id: string
  application: string
  reference: string
  sent_at: string
  confirmation_text: string
  status: 'unconfirmed' | 'needs_acknowledgement' | 'confirmed'
  notes: string
  created_at: string
}

export type FieldCard = {
  field: string
  label: string
  hint: string
  where_to_get: string
  accepted_variants: string[]
  have_it: boolean
  last_reviewed: string
  source_url: string
}

export type FieldCardResult = {
  language: Language
  form_key: string
  cards: FieldCard[]
  note: string
}

export type CitationLint = {
  citation_map: {
    id: number
    marker: string
    title: string
    url: string
    last_checked: string
    stale: boolean
  }[]
  markers: number[]
  resolved: number[]
  unresolved: number[]
  claims_without_citation: boolean
  stale_sources: string[]
  note: string
}

export type PreflightCard = {
  language: Language
  title: string
  estimated_minutes: number
  documents: { field: string; label: string; where: string }[]
  language_rule: string
  save_rules: string[]
  attempt_rules: string[]
  checklist: string[]
  source_url: string
  partial_template_notice: string
}

export type PrivacySnapshot = {
  local_only: boolean
  database_path: string
  external_services: string[]
  network_calls: { destination: string; purpose: string; external: boolean }[]
  stored_categories: { table: string; records: number }[]
  ai_visibility: string
  deletion_scope: string
  export_endpoint: string
}

export type ConsentRecord = {
  id: string
  purpose: string
  version: string
  notice_text: string
  accepted: number
  withdrawal_notes: string
  created_at: string
}

export type DocumentRecord = {
  id: string
  label: string
  issuer: string
  issue_date: string
  expiry_date: string
  document_hash: string
  last_used_form: string
  notes: string
  expired: boolean
  created_at: string
}

export type LanguageOverlay = {
  language: Language
  form_key: string
  labels: {
    field: string
    interface_label: string
    answer_language: string
    hint: string
  }[]
  legal_terms_not_translated: string[]
  note: string
}

export type AccessibilityExport = {
  language: Language
  form_key: string
  html: string
  text: string
  checks: { name: string; passed: boolean; detail: string }[]
  manual_checks: string[]
  note: string
}

export type DocumentAnswer = {
  filename: string
  question: string
  answer: string
  citations: {
    filename: string
    page: number
    chunk_id: string
    text: string
    score: number
    excerpt: string
  }[]
  confidence: string
  disclaimer: string
}

export type OcrRoute = {
  language: Language
  detected_scripts: string[]
  engine: string
  reason: string
  normalized_text: string
  items: { box?: number[][]; text: string; confidence: number }[]
  mean_confidence: number
  postprocessing: string[]
  disclaimer: string
}

export type ModelHealth = {
  status: string
  models: {
    name: string
    path: string
    available: boolean
    size_bytes: number
    checksum_prefix: string
  }[]
  rapidocr_available: boolean
  rapidocr_version: string
  ollama_path: string
  ollama_path_exists: boolean
  rag_records: number
  browser_speech: string
  checked_at: string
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

function body(value: unknown): string {
  return JSON.stringify(value)
}

export function getDrafts(): Promise<{ drafts: DraftRecord[] }> {
  return request('/api/recovery/drafts')
}

export function saveDraft(input: {
  id?: string
  title: string
  form_key: string
  values: Record<string, string>
  state: DraftState
  language: Language
}): Promise<DraftRecord> {
  return request('/api/recovery/drafts', { method: 'POST', body: body(input) })
}

export function exportDraft(id: string): Promise<DraftRecord & { ocr_reviews: SavedOcrReview[]; receipts: ReceiptRecord[]; notice: string }> {
  return request(`/api/recovery/drafts/${encodeURIComponent(id)}/export`)
}

export function reviewOcr(input: { text: string; form_key?: string; language: Language; boxes?: unknown[] }): Promise<OcrReviewResult> {
  return request('/api/recovery/ocr/review', { method: 'POST', body: body(input) })
}

export function saveOcrReviews(input: { draft_id?: string; items: OcrItem[] }): Promise<{ saved: SavedOcrReview[] }> {
  return request('/api/recovery/ocr/save', { method: 'POST', body: body(input) })
}

export function getOcrReviews(): Promise<{ reviews: SavedOcrReview[] }> {
  return request('/api/recovery/ocr/reviews')
}

export function generateAliases(input: { fact_key: string; value: string; language: Language }): Promise<{ fact_key: string; variants: AliasVariant[] }> {
  return request('/api/recovery/aliases/generate', { method: 'POST', body: body(input) })
}

export function getAliases(): Promise<{ aliases: AliasVariant[] }> {
  return request('/api/recovery/aliases')
}

export function saveAliases(input: { fact_key: string; variants: AliasVariant[] }): Promise<{ saved: AliasVariant[] }> {
  return request('/api/recovery/aliases', { method: 'POST', body: body(input) })
}

export function deleteAlias(id: string): Promise<{ ok: boolean }> {
  return request(`/api/recovery/aliases/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function buildHandoff(input: {
  application: string
  step: string
  error_text: string
  stage: string
  reference: string
  completed: string[]
  attempts: string[]
  documents: string[]
  redacted: boolean
}): Promise<HandoffPacket> {
  return request('/api/recovery/handoff', { method: 'POST', body: body(input) })
}

export function saveHandoff(input: Parameters<typeof buildHandoff>[0]): Promise<HandoffPacket> {
  return request('/api/recovery/handoff/save', { method: 'POST', body: body(input) })
}

export function getHandoffs(): Promise<{ packets: HandoffPacket[] }> {
  return request('/api/recovery/handoff')
}

export function decodeError(input: { error_text: string; language: Language }): Promise<ErrorDecode> {
  return request('/api/recovery/errors/decode', { method: 'POST', body: body(input) })
}

export function getReceipts(): Promise<{ receipts: ReceiptRecord[] }> {
  return request('/api/recovery/receipts')
}

export function saveReceipt(input: {
  application: string
  reference: string
  sent_at: string
  status: ReceiptRecord['status']
  confirmation_text: string
  notes: string
}): Promise<ReceiptRecord> {
  return request('/api/recovery/receipts', { method: 'POST', body: body(input) })
}

export function confirmReceipt(id: string, confirmation_text: string): Promise<ReceiptRecord> {
  return request(`/api/recovery/receipts/${encodeURIComponent(id)}/confirm`, { method: 'POST', body: body({ confirmation_text }) })
}

export function deleteReceipt(id: string): Promise<{ ok: boolean }> {
  return request(`/api/recovery/receipts/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function buildFieldCards(input: { form_key: string; language: Language; facts: Record<string, string> }): Promise<FieldCardResult> {
  return request('/api/recovery/field-cards', { method: 'POST', body: body(input) })
}

export function lintCitations(input: { text: string; sources: unknown[] }): Promise<CitationLint> {
  return request('/api/recovery/citations/lint', { method: 'POST', body: body(input) })
}

export function buildPreflight(input: { form_key: string; language: Language }): Promise<PreflightCard> {
  return request('/api/recovery/preflight', { method: 'POST', body: body(input) })
}

export function getPrivacy(): Promise<PrivacySnapshot> {
  return request('/api/recovery/privacy')
}

export function getConsents(): Promise<{ consents: ConsentRecord[] }> {
  return request('/api/recovery/consents')
}

export function saveConsent(input: {
  purpose: string
  version: string
  notice_text: string
  accepted: boolean
  withdrawal_notes: string
}): Promise<ConsentRecord> {
  return request('/api/recovery/consents', { method: 'POST', body: body(input) })
}

export function deleteConsent(id: string): Promise<{ ok: boolean }> {
  return request(`/api/recovery/consents/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function getDocuments(): Promise<{ documents: DocumentRecord[] }> {
  return request('/api/recovery/documents')
}

export function saveDocument(input: {
  label: string
  issuer: string
  issue_date: string
  expiry_date: string
  summary_text: string
  last_used_form: string
  notes: string
}): Promise<DocumentRecord> {
  return request('/api/recovery/documents', { method: 'POST', body: body(input) })
}

export function deleteDocument(id: string): Promise<{ ok: boolean }> {
  return request(`/api/recovery/documents/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function buildLanguageOverlay(input: { form_key: string; language: Language }): Promise<LanguageOverlay> {
  return request('/api/recovery/language-overlay', { method: 'POST', body: body(input) })
}

export function buildAccessibilityExport(input: {
  form_key: string
  language: Language
  title: string
  values: Record<string, string>
}): Promise<AccessibilityExport> {
  return request('/api/recovery/accessibility/export', { method: 'POST', body: body(input) })
}

export function askDocument(input: { filename: string; document_text: string; question: string }): Promise<DocumentAnswer> {
  return request('/api/recovery/ask-document', { method: 'POST', body: body(input) })
}

export function routeOcr(input: { text: string; language: Language }): Promise<OcrRoute> {
  return request('/api/recovery/ocr/router', { method: 'POST', body: body(input) })
}

export async function routeOcrImage(file: File, language: Language): Promise<OcrRoute> {
  const ocr = await recognizeImage(file, language)
  const form = new FormData()
  form.append('file', file)
  form.append('language', language)
  form.append('text', ocr.text)
  form.append('boxes', JSON.stringify(ocr.boxes))
  const response = await fetch(`${API_BASE}/api/recovery/ocr/router/image`, {
    method: 'POST',
    credentials: 'include',
    body: form,
  })
  if (!response.ok) {
    const detail = await response.json().catch(() => ({ detail: 'OCR routing failed' }))
    throw new Error(detail.detail ?? 'OCR routing failed')
  }
  return (await response.json()) as OcrRoute
}

export function getModelHealth(): Promise<ModelHealth> {
  return request('/api/recovery/model-health')
}

export function exportRecovery(): Promise<Record<string, unknown>> {
  return request('/api/recovery/export')
}

export function deleteRecoveryData(): Promise<{ deleted: Record<string, number>; notice: string }> {
  return request('/api/recovery/data', { method: 'DELETE' })
}
