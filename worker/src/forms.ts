import type { Env, UserRecord } from './types'
import { fail, json, pdfResponse, readJson } from './http'
import { chatJson } from './ai'
import { TEMPLATES, findTemplate, isKnownTemplate } from './templates'
import type { FormField, FormTemplate } from './templates'
import { normalizeLanguage, simplePdf } from './util'

type AgentFieldUpdate = {
  field: string
  value: string
  confidence: number
  reason: string
}

type AgentValidationIssue = {
  field: string
  label: string
  type: string
  message: string
}

type AgentQuestion = {
  id: string
  label: string
  question: string
  asked_field?: string
}

type AgentProgress = {
  filled: number
  total: number
  percent: number
}

type AgentReply = {
  language: string
  intent: string
  text: string
  field_updates: AgentFieldUpdate[]
  values: Record<string, string>
  validation_issues: AgentValidationIssue[]
  question: AgentQuestion | null
  requires_review: boolean
  submitted: boolean
  progress: AgentProgress
  model: string
  emotion?: string
  tone?: string
  pace?: number
}

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function asText(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return fallback
}

function asBool(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function errorDetail(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function languageKey(language: string): 'en' | 'te' | 'hi' {
  const name = normalizeLanguage(language)
  return name === 'Telugu' ? 'te' : name === 'Hindi' ? 'hi' : 'en'
}

function labelFor(field: FormField, language: string): string {
  return field.labels[languageKey(language)] ?? field.labels.en ?? field.id
}

function questionFor(field: FormField, language: string): AgentQuestion {
  const label = labelFor(field, language)
  const hint = field.hints?.[languageKey(language)] ?? field.hints?.en
  const name = normalizeLanguage(language)
  const question = name === 'Telugu'
    ? `${label}${hint ? ` (${hint})` : ''} నమోదు చేయండి?`
    : name === 'Hindi'
      ? `${label}${hint ? ` (${hint})` : ''} दर्ज करें?`
      : `What is your ${label}${hint ? ` (${hint})` : ''}?`
  return { id: field.id, label, question, asked_field: field.id }
}

function missingFor(field: FormField, language: string): { id: string; label: string; question: string } {
  const { id, label, question } = questionFor(field, language)
  return { id, label, question }
}

function validDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function normalizeDate(value: string): string | null {
  const trimmed = value.trim()
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed)
  if (iso) return validDate(Number(iso[1]), Number(iso[2]), Number(iso[3]))
  const numeric = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(trimmed)
  if (numeric) {
    const first = Number(numeric[1])
    const second = Number(numeric[2])
    let year = Number(numeric[3])
    if (year < 100) year += year < 70 ? 2000 : 1900
    const dayFirst = first <= 31 && second <= 12
    const day = dayFirst ? first : second
    const month = dayFirst ? second : first
    if (day > 31 || month > 12) return null
    return validDate(year, month, day)
  }
  const parsed = Date.parse(trimmed)
  if (!Number.isNaN(parsed)) return new Date(parsed).toISOString().slice(0, 10)
  return null
}

const FIELD_ALIASES: Record<string, string> = {
  name: 'full_name',
  fullname: 'full_name',
  'full name': 'full_name',
  'father name': 'father_name',
  "father's name": 'father_name',
  fathername: 'father_name',
  'mobile number': 'mobile',
  phone: 'mobile',
  'phone number': 'mobile',
  dob: 'date_of_birth',
  'date of birth': 'date_of_birth',
  'full address': 'address',
  address: 'address',
  'pan card number': 'pan_card_number',
  'pan number': 'pan_card_number',
  pancardnumber: 'pan_card_number',
}

function canonicalFieldKey(value: string): string {
  return value.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ')
}

function resolveFieldId(value: string, template: FormTemplate): string | null {
  const raw = value.trim()
  if (template.fields.some((field) => field.id === raw)) return raw
  const key = canonicalFieldKey(raw)
  const candidates = [key, key.replace(/\s/g, '')]
  for (const candidate of candidates) {
    if (template.fields.some((field) => field.id === candidate)) return candidate
    const alias = FIELD_ALIASES[candidate]
    if (alias && template.fields.some((field) => field.id === alias)) return alias
  }
  return null
}

function stripAnswerPrefix(value: string): string {
  return value
    .trim()
    .replace(/^(my\s+|the\s+|it'?s\s+|i\s+am\s+)/i, '')
    .replace(/^(name|full name|date of birth|dob|mobile number|mobile|phone number|phone|address|father'?s? name|father name|pan card number|pan number)\s*(is|are|:|-)?\s*/i, '')
    .replace(/^(నా|మీ|మీరు)\s+/u, '')
    .replace(/^(मेरा|मेरी|आपका|आपकी)\s+/u, '')
    .replace(/[.!?]+$/, '')
    .trim()
}

function isMetaAnswer(value: string): boolean {
  const text = value.trim().toLowerCase()
  return /^(ok|okay|thanks|thank you|hello|hi|hey|what'?s? next|what next|next|next question|next field|tell me (the )?next|please (ask|continue)|continue|repeat that|repeat|ఓకే|ధన్యవాదాలు|अगला|कृपया)$/.test(text)
}

function isGreetingOnly(value: string): boolean {
  const text = value.trim().toLowerCase()
  if (!text) return true
  if (/^(hi|hey|hello|namaste|vanakkam|నమస్తే|नमस्ते)[.!?\s]*(how (?:can|may) (?:i|we) help(?: you)?[.!?\s]*)?$/.test(text)) return true
  if (/^how (?:can|may) (?:i|we) help(?: you)?[.!?\s]*$/.test(text)) return true
  return /^(thank(?: you)?|thanks|ok|okay|ధన్యవాదాలు|धन्यवाद)[.!?\s]*$/.test(text)
}

function extractAnswerForField(field: FormField, message: string): string {
  const cleaned = stripAnswerPrefix(message)
  if (!cleaned) return ''
  if (field.type !== 'true_false' && isMetaAnswer(cleaned)) return ''
  if (field.type === 'date') return normalizeDate(cleaned) ?? ''
  if (field.type === 'tel') {
    const digits = cleaned.replace(/\D/g, '')
    return digits.length >= 6 && digits.length <= 15 ? digits : ''
  }
  if (field.options?.length) {
    const lower = cleaned.toLowerCase()
    const exact = field.options.find((option) => option.toLowerCase() === lower)
    if (exact) return exact
    return field.options.find((option) => lower.includes(option.toLowerCase())) ?? ''
  }
  if (field.type === 'true_false') {
    if (/^(yes|true|ready|available|ok|okay|అవును|ఉంది|सही|हाँ|हां|उपलब्ध)$/i.test(cleaned)) return 'Yes'
    if (/^(no|false|not ready|unavailable|లేదు|नहीं|नाहीं)$/i.test(cleaned)) return 'No'
  }
  return cleaned.length > 60 ? cleaned.slice(0, 60).trim() : cleaned
}

function lastAskedField(history: unknown[], template: FormTemplate, values: Record<string, string>): string | null {
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const item = asObject(history[index])
    if (asText(item.role).toLowerCase() !== 'assistant') continue
    const field = resolveFieldId(asText(item.asked_field), template)
    if (!field) continue
    if (asText(values[field])) continue
    return field
  }
  return null
}

function fieldDescription(field: FormField, language: string): string {
  const options = field.options?.length ? `; options: ${field.options.join(', ')}` : ''
  return `- ${field.id} [${field.type}] ${labelFor(field, language)}${options}`
}

function extractValues(source: unknown, template: FormTemplate): Record<string, string> {
  const root = asObject(source)
  const raw = 'values' in root ? asObject(root.values) : root
  const values: Record<string, string> = {}
  for (const field of template.fields) {
    if (!(field.id in raw)) continue
    const value = asText(raw[field.id])
    if (!value) continue
    values[field.id] = field.type === 'date' ? normalizeDate(value) ?? value : value
  }
  return values
}

function knownTemplate(key: string): boolean {
  return isKnownTemplate(key)
}

async function analyze(request: Request, env: Env, user: UserRecord): Promise<Response> {
  const contentType = request.headers.get('Content-Type') ?? ''
  if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
    return fail(400, 'Form analysis requires a multipart/form-data request body.')
  }
  let data: FormData
  try {
    data = await request.formData()
  } catch (error) {
    return fail(400, `Invalid form data: ${errorDetail(error)}`)
  }
  const text = asText(data.get('text'))
  const file = data.get('file')
  const language = normalizeLanguage(asText(data.get('language'), user.preferred_language))
  const providedKey = asText(data.get('form_key'))
  if (!text) {
    if (providedKey && knownTemplate(providedKey)) {
      const guidedTemplate = findTemplate(providedKey)
      const values: Record<string, string> = {}
      const missing = guidedTemplate.fields.map((field) => missingFor(field, language))
      return json({
        template: guidedTemplate,
        values,
        missing,
        ocr_text: '',
        ocr_engine: 'none',
        form_engine: 'guided-template',
        source_url: guidedTemplate.source_url,
      })
    }
    if (file && typeof file !== 'string') {
      return fail(400, 'Run OCR in the browser first, then send the recognized text in the text field; this Worker does not OCR uploaded files.')
    }
    return fail(400, 'Provide OCR text in the text field so the form can be analyzed.')
  }

  let template: FormTemplate
  if (providedKey) {
    if (!knownTemplate(providedKey)) return fail(400, `Unknown form_key: ${providedKey}`)
    template = findTemplate(providedKey)
  } else {
    let inferred: unknown
    try {
      inferred = await chatJson<unknown>(
        env,
        'You classify scanned government forms. Return JSON only with the single key form_key.',
        `Available form keys: ${TEMPLATES.map((item) => item.key).join(', ')}\nOCR text:\n${text.slice(0, 20000)}`,
      )
    } catch (error) {
      throw new Error(`Form type inference failed: ${errorDetail(error)}`)
    }
    const inferredKey = asText(asObject(inferred).form_key ?? inferred)
    if (!knownTemplate(inferredKey)) throw new Error(`Form type inference returned an unknown form_key: ${inferredKey || '(empty)'}`)
    template = findTemplate(inferredKey)
  }

  let extracted: unknown
  try {
    extracted = await chatJson<unknown>(
      env,
      'You extract government form values from OCR text. Return JSON only as {"values":{"field_id":"value"}}. Use only the listed field ids. Convert every date to YYYY-MM-DD, including DD/MM/YYYY and month names. Leave unknown fields out. Do not invent personal information.',
      `Template: ${template.key}\nLanguage: ${language}\nFields:\n${template.fields.map((field) => fieldDescription(field, language)).join('\n')}\nOCR text:\n${text.slice(0, 20000)}`,
    )
  } catch (error) {
    throw new Error(`Form value extraction failed: ${errorDetail(error)}`)
  }

  const values = extractValues(extracted, template)
  const missing = template.fields
    .filter((field) => !asText(values[field.id]))
    .map((field) => missingFor(field, language))
  return json({
    template,
    values,
    missing,
    ocr_text: text,
    ocr_engine: 'browser-ocr',
    form_engine: 'workers-ai',
    source_url: template.source_url,
  })
}

async function converse(request: Request, env: Env, user: UserRecord): Promise<Response> {
  const body = await readJson<Record<string, unknown>>(request)
  const message = asText(body.message)
  if (!message) return fail(400, 'Message is required.')
  const language = normalizeLanguage(asText(body.language, user.preferred_language))
  const providedKey = asText(body.form_key)
  if (providedKey && !knownTemplate(providedKey)) return fail(400, `Unknown form_key: ${providedKey}`)
  const template = findTemplate(providedKey || undefined)
  if (body.values !== undefined && (!body.values || typeof body.values !== 'object' || Array.isArray(body.values))) {
    return fail(400, 'values must be an object of field ids to values.')
  }
  const allowed = new Set(template.fields.map((field) => field.id))
  const values: Record<string, string> = {}
  for (const [key, value] of Object.entries(asObject(body.values))) {
    const field = resolveFieldId(key, template) ?? key
    values[field] = asText(value)
  }
  const history = asArray(body.history).slice(-20)
  const expectedField = lastAskedField(history, template, values)

  let draft: unknown
  try {
    draft = await chatJson<unknown>(
      env,
      'You are FormEase AI, a warm and emotionally aware voice form-filling assistant. Be conversational like ChatGPT: understand intent, notice feelings, acknowledge them briefly, adapt your tone, and guide one step at a time. Return JSON only: {"language":"English|Telugu|Hindi","intent":"string","text":"string","field_updates":[{"field":"id","value":"string","confidence":0,"reason":"string"}],"validation_issues":[{"field":"id","label":"string","type":"string","message":"string"}],"question":{"id":"id","label":"string","question":"string","asked_field":"id"}|null,"requires_review":false,"submitted":false,"emotion":"neutral|happy|hopeful|calm|curious|confused|worried|nervous|frustrated|sad|urgent|angry","tone":"warm|calm|encouraging|respectful|gentle|direct|professional","pace":0.85}. Always write text and questions in the requested response language, while understanding English, Telugu and Hindi input even when mixed. Do not translate personal names, account numbers or document numbers. Use only field ids from the template, never invent fields, convert dates to YYYY-MM-DD, ask for only one missing field at a time, confirm values naturally, gently flag likely mistakes, never submit unless the user clearly asks and all fields are valid. Treat the expected field as the answer the user is responding to and always move to the next missing field after a valid answer. Never return a greeting while a form is active. For confused users explain the field in simpler words. For worried, nervous or sad users reassure briefly and use pace 0.85. For urgent users give the shortest safe next step and use pace 1.1. For frustrated users acknowledge the difficulty and keep the answer short. Few-shot examples: "My name is Ravi Kumar" with Telugu response updates full_name and asks the next missing field in Telugu; "నాకు ఇది అర్థం కావడం లేదు" responds in simple Telugu with emotion confused; "मुझे जल्दी है" responds in concise Hindi with emotion urgent; "I am scared I will make a mistake" responds gently with emotion worried and pace 0.85.',
      `Template: ${template.key}\nLanguage: ${language}\nExpected field to answer: ${expectedField ?? 'none'}\nFields:\n${template.fields.map((field) => fieldDescription(field, language)).join('\n')}\nCurrent values: ${JSON.stringify(values)}\nHistory: ${JSON.stringify(history)}\nUser message: ${message}`,
    )
  } catch {
    draft = {}
  }

  const root = asObject(draft)
  const fieldUpdates: AgentFieldUpdate[] = []
  for (const item of asArray(root.field_updates)) {
    const raw = asObject(item)
    const field = resolveFieldId(asText(raw.field), template)
    const value = asText(raw.value)
    if (!field || !allowed.has(field) || !value) continue
    const fieldDef = template.fields.find((candidate) => candidate.id === field)
    const confidence = typeof raw.confidence === 'number' && Number.isFinite(raw.confidence)
      ? Math.max(0, Math.min(1, raw.confidence))
      : 0.8
    fieldUpdates.push({
      field,
      value: fieldDef?.type === 'date' ? normalizeDate(value) ?? value : value,
      confidence,
      reason: asText(raw.reason, 'Extracted from the user message.'),
    })
  }
  if (expectedField && !fieldUpdates.some((update) => update.field === expectedField)) {
    const expectedDef = template.fields.find((field) => field.id === expectedField)
    const extracted = expectedDef ? extractAnswerForField(expectedDef, message) : ''
    if (extracted) {
      fieldUpdates.push({
        field: expectedField,
        value: expectedDef?.type === 'date' ? normalizeDate(extracted) ?? extracted : extracted,
        confidence: 0.9,
        reason: 'Anchored to the asked field.',
      })
    }
  }
  for (const update of fieldUpdates) values[update.field] = update.value

  const validationIssues: AgentValidationIssue[] = []
  for (const item of asArray(root.validation_issues)) {
    const raw = asObject(item)
    const field = resolveFieldId(asText(raw.field), template)
    if (!field || !allowed.has(field)) continue
    const fieldDef = template.fields.find((candidate) => candidate.id === field)
    validationIssues.push({
      field,
      label: asText(raw.label, fieldDef ? labelFor(fieldDef, language) : field),
      type: asText(raw.type, 'invalid_format'),
      message: asText(raw.message, 'This value needs review.'),
    })
  }
  const issueFields = new Set(validationIssues.map((issue) => issue.field))
  for (const field of template.fields) {
    const value = asText(values[field.id])
    if (!value || issueFields.has(field.id)) continue
    if (field.type === 'date' && !normalizeDate(value)) {
      validationIssues.push({ field: field.id, label: labelFor(field, language), type: 'invalid_date', message: 'Use a valid date in YYYY-MM-DD format.' })
      issueFields.add(field.id)
    } else if (field.type === 'tel' && (value.replace(/\D/g, '').length < 6 || value.replace(/\D/g, '').length > 15)) {
      validationIssues.push({ field: field.id, label: labelFor(field, language), type: 'invalid_phone', message: 'Enter a valid phone number with 6 to 15 digits.' })
      issueFields.add(field.id)
    } else if (field.options?.length && !field.options.some((option) => option.toLowerCase() === value.toLowerCase())) {
      validationIssues.push({ field: field.id, label: labelFor(field, language), type: 'invalid_option', message: `Choose one of: ${field.options.join(', ')}.` })
      issueFields.add(field.id)
    }
  }

  const missing = template.fields.filter((field) => !asText(values[field.id]))
  const targetId = validationIssues[0]?.field ?? missing[0]?.id
  const target = targetId ? template.fields.find((field) => field.id === targetId) : undefined
  let intent = asText(root.intent, fieldUpdates.length ? 'provide_field' : 'answer')
  if (target && /^(greeting|general|small.?talk|chat|hello|hi|thanks|thankyou|thank you)$/i.test(intent.toLowerCase())) {
    intent = 'provide_field'
  }
  const wantsSubmit = /\b(submit|submitted|finish|finished|send|done)\b|సమర్ప|जमा|भेज/i.test(message) || intent.toLowerCase() === 'submit'
  const submitted = (wantsSubmit || asBool(root.submitted)) && missing.length === 0 && validationIssues.length === 0
  const requiresReview = asBool(root.requires_review) || submitted || validationIssues.length > 0 || (wantsSubmit && missing.length > 0)

  let question: AgentQuestion | null = null
  if (target) {
    const rawQuestion = asObject(root.question)
    const questionField = resolveFieldId(asText(rawQuestion.asked_field ?? rawQuestion.id), template)
    const questionText = asText(rawQuestion.question)
    question = questionField === target.id && questionText && !isGreetingOnly(questionText)
      ? {
          id: target.id,
          label: asText(rawQuestion.label, labelFor(target, language)),
          question: questionText,
          asked_field: target.id,
        }
      : questionFor(target, language)
  }

  const fallbackText = submitted
    ? 'The form is complete and ready for review.'
    : question
      ? question.question
      : 'I have updated the form with the details you provided.'
  const modelText = asText(root.text)
  const emotions = new Set(['neutral', 'happy', 'hopeful', 'calm', 'curious', 'confused', 'worried', 'nervous', 'frustrated', 'sad', 'urgent', 'angry'])
  const detectedEmotion = asText(root.emotion).toLowerCase()
  const emotion = emotions.has(detectedEmotion) ? detectedEmotion : 'neutral'
  const tone = asText(root.tone, 'warm')
  const rawPace = Number(root.pace)
  const pace = Number.isFinite(rawPace) ? Math.max(0.85, Math.min(1.15, rawPace)) : 1
  const reply: AgentReply = {
    language: normalizeLanguage(asText(root.language, language)),
    intent,
    text: modelText && !isGreetingOnly(modelText) ? modelText : fallbackText,
    field_updates: fieldUpdates,
    values,
    validation_issues: validationIssues,
    question,
    requires_review: requiresReview,
    submitted,
    progress: {
      filled: template.fields.length - missing.length,
      total: template.fields.length,
      percent: template.fields.length ? Math.round(((template.fields.length - missing.length) / template.fields.length) * 100) : 100,
    },
    model: 'llama-3.3-70b-fast',
    emotion,
    tone,
    pace,
  }
  return json(reply)
}

async function formPdf(request: Request, user: UserRecord): Promise<Response> {
  const body = await readJson<Record<string, unknown>>(request)
  const providedKey = asText(body.form_key)
  if (providedKey && !knownTemplate(providedKey)) return fail(400, `Unknown form_key: ${providedKey}`)
  const template = findTemplate(providedKey || undefined)
  if (body.values !== undefined && (!body.values || typeof body.values !== 'object' || Array.isArray(body.values))) {
    return fail(400, 'values must be an object of field ids to values.')
  }
  const values: Record<string, string> = {}
  for (const [key, value] of Object.entries(asObject(body.values))) values[key] = asText(value)
  const missingFields = template.fields.filter((field) => !asText(values[field.id]))
  if (missingFields.length) {
    const labels = missingFields.map((field) => labelFor(field, 'English')).join(', ')
    return fail(409, `Complete ${missingFields.length} fields before downloading: ${labels}`)
  }
  const lines = template.fields.map((field) => `${labelFor(field, 'English')}: ${asText(values[field.id])}`)
  lines.push(`Source: ${template.source_url}`)
  if (user.full_name) lines.push(`Prepared by: ${user.full_name}`)
  return pdfResponse(simplePdf(`${template.title.en} - filled form`, lines), `${template.key}_filled.pdf`)
}

async function documentPdf(request: Request): Promise<Response> {
  const body = await readJson<Record<string, unknown>>(request)
  const title = asText(body.title)
  if (!title) return fail(400, 'A document title is required.')
  if (!Array.isArray(body.lines)) return fail(400, 'lines must be an array of strings.')
  const lines = body.lines.map((line, index) => {
    const value = asText(line)
    if (!value) throw new Error(`lines[${index}] must be a non-empty string.`)
    return value
  })
  const filename = (asText(body.filename, title) || 'formease_document').replace(/[^a-z0-9._-]+/gi, '_')
  return pdfResponse(simplePdf(title, lines), filename.endsWith('.pdf') ? filename : `${filename}.pdf`)
}

export async function handleFormsApi(request: Request, env: Env, path: string, user: UserRecord): Promise<Response | null> {
  const route = path.replace(/\/+$/, '')
  if (route === 'forms/templates') {
    if (request.method !== 'GET') return fail(405, 'Method not allowed for form templates.')
    return json({ templates: TEMPLATES })
  }
  if (route === 'forms/analyze') {
    if (request.method !== 'POST') return fail(405, 'Method not allowed for form analysis.')
    return analyze(request, env, user)
  }
  if (route === 'forms/converse') {
    if (request.method !== 'POST') return fail(405, 'Method not allowed for form conversation.')
    return converse(request, env, user)
  }
  if (route === 'forms/pdf') {
    if (request.method !== 'POST') return fail(405, 'Method not allowed for PDF generation.')
    return formPdf(request, user)
  }
  if (route === 'documents/pdf') {
    if (request.method !== 'POST') return fail(405, 'Method not allowed for document PDF generation.')
    return documentPdf(request)
  }
  return null
}
