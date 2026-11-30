import { API_BASE } from './api'
import { recognizeImage } from './ocr'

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

const PENDING_FORM_KEY = 'formease_pending_form_analysis_v2'
const PENDING_FORM_EVENT = 'formease-pending-form'
let pendingForm: FormAnalysis | null = null

const FORM_START_MARKERS: Record<string, string[]> = {
  'learning-driving-licence': ['learning driving licence', 'learner licence', 'learner license', 'lern', 'lerrn', 'licence', 'license', 'driving licence', 'driving license', 'లెర్నర్', 'డ్రైవింగ్', 'లైసెన్స్', 'लर्नर', 'ड्राइविंग', 'लाइसेंस'],
  passport: ['passport', 'పాస్\u200cపోర్ట్', 'पासपोर्ट'],
  'aadhaar-card': ['aadhaar', 'uidai', 'aadhaar card', 'ఆధార్', 'आधार'],
  scholarship: ['scholarship', 'స్కాలర్\u200cషిప్', 'छात्रवृत्ति'],
  'bank-account': ['bank account', 'savings account', 'బ్యాంక్ ఖాతా', 'बैंक खाता'],
  'pan-card': ['pan card', 'pan application', 'pan number', 'permanent account number', 'ప్యాన్ కార్డ్', 'పాన్ కార్డ్', 'పాన్', 'पैन कार्ड', 'पैन', 'पान कार्ड'],
  'gst-registration': ['gst', 'gst registration', 'జీఎస్టీ', 'जीएसटी'],
}

const FORM_START_VERBS = [
  'fill',
  'complete',
  'start',
  'begin',
  'apply for',
  'apply',
  'need a',
  'need to',
  'want a',
  'want to',
  'want learner',
  'need learner',
  'want licence',
  'need licence',
  'want license',
  'need license',
  'need for',
  'needed for',
  'fields do i need',
  'documents required',
  'documents needed',
  'what documents',
  'required documents',
  'requirements for',
  'help me',
  'guide me',
  'నింప',
  'భర',
  'హెల్ప్',
  'చూపించు',
  'शुरू',
  'आवेदन',
  'भर',
  'मदद',
  'दिखाओ',
]

const EXACT_GENERAL_CHAT = /^(hi|hey|hello|what'?s up|whats up|sup|how'?s it going|thanks|thank you|ok|okay|good morning|good afternoon|good evening|bye|goodbye)[.!?\s]*$/i

const GENERAL_CHAT_MARKERS = [
  'general conversation',
  'general chat',
  'just chat',
  'normal conversation',
  'small talk',
  'how are you',
  'who are you',
  'what can you do',
  'tell me about yourself',
  'tell me a joke',
  'stop form',
  'cancel form',
  'exit form',
  'leave form',
  'forget form',
  'not now',
  'always talking',
  'stop talking',
  'just answer',
  'answer my question',
  'answer simply',
  'not answering',
  'why the hell',
  'you are always',
  "you're always",
  'do you know my name',
  'what is my name',
  "what's my name",
  'tell me my name',
  'what did i say',
  'what was my last',
  'repeat that',
  'what do you know about me',
  'సాధారణ సంభాషణ',
  'సాధారణ చాట్',
  'ఎలా ఉన్నారు',
  'మీరు ఎవరు',
  'ధన్యవాదాలు',
  'ఎప్పుడూ చెబుతున్నారు',
  'సమాధానం చెప్పు',
  'నా పేరు తెలుసా',
  'నా పేరు ఏమిటి',
  'మీరు నన్ను గుర్తుంచుకుంటారా',
  'ఫారమ్ ఆపు',
  'ఫారమ్ రద్దు',
  'सामान्य बातचीत',
  'सामान्य चैट',
  'आप कैसे हैं',
  'आप कौन हैं',
  'धन्यवाद',
  'हमेशा बोल',
  'जवाब दो',
  'मेरा नाम क्या है',
  'मुझे पहचानते हो',
  'फ़ॉर्म बंद',
  'फॉर्म रद्द',
]

const FORM_EXIT_MARKERS = [
  'stop form',
  'cancel form',
  'exit form',
  'leave form',
  'forget form',
  'not now',
  'stop talking about',
  'ఫారమ్ ఆపు',
  'ఫారమ్ రద్దు',
  'फ़ॉर्म बंद',
  'फॉर्म रद्द',
  'ab form',
  'abb form',
]

export function isGeneralConversation(text: string): boolean {
  const value = text.toLowerCase().trim()
  if (!value) return false
  if (EXACT_GENERAL_CHAT.test(value)) return true
  return GENERAL_CHAT_MARKERS.some((marker) => value.includes(marker))
}

export function isFormExitRequest(text: string): boolean {
  const value = text.toLowerCase()
  return FORM_EXIT_MARKERS.some((marker) => value.includes(marker))
}

export function detectFormStartKey(text: string): string | null {
  if (isGeneralConversation(text)) return null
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
  let text = input.text
  if (input.file && !text?.trim()) {
    const ocr = await recognizeImage(input.file, input.language)
    text = ocr.text
  }
  const body = new FormData()
  body.append('language', input.language)
  if (input.formKey) body.append('form_key', input.formKey)
  if (text?.trim()) body.append('text', text)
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
  // Built on the device so Telugu and Hindi text prints correctly (see lib/pdf.ts).
  const [{ buildFormPdf, savePdf }, { findTemplate, isKnownTemplate }, { toLang }] = await Promise.all([
    import('./pdf'),
    import('../../shared/forms/templates'),
    import('../../shared/forms/i18n'),
  ])
  if (isKnownTemplate(formKey)) {
    const template = findTemplate(formKey)
    const lang = toLang(language)
    const blob = await buildFormPdf({
      template,
      values,
      lang,
      nextSteps: template.next_steps?.[lang] ?? template.next_steps?.en,
      consentText: 'I confirm these details are correct, and I will submit this form myself at the official office or website.',
      draftNote: 'This is a filled draft to help you. It is not submitted anywhere.',
    })
    await savePdf(blob, `${formKey}_filled.pdf`)
    return
  }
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
  const { savePdf: save } = await import('./pdf')
  await save(await response.blob(), `${formKey}_filled.pdf`)
}

/** Server-made PDF, used only if the device cannot make one. */
export async function downloadServerPdf(formKey: string, values: Record<string, string>, fileName: string): Promise<void> {
  const response = await fetch(`${API_BASE}/api/forms/pdf`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ form_key: formKey, values, language: 'English' }),
  })
  if (!response.ok) {
    const detail = await response.json().catch(() => ({ detail: 'PDF creation failed' }))
    throw new Error(detail.detail ?? 'PDF creation failed')
  }
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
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
