import type { Env, UserRecord } from './types'
import { fail, json, pdfResponse, readJson } from './http'
import { chatJson } from './ai'
import { formTurn, type HistoryItem } from './agent'
import { TEMPLATES, findTemplate, isKnownTemplate, toLegacyTemplate } from './templates'
import type { FormField, FormTemplate } from './templates'
import { formValues, missingRequired, questionFor, visibleFields } from '../../shared/forms/engine'
import { langName, pick, toLang } from '../../shared/forms/i18n'
import { displayValue, parseAnswer } from '../../shared/forms/parse'
import { simplePdf } from './util'

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function asText(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return fallback
}

function errorDetail(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function readValues(raw: unknown): Record<string, string> {
  const values: Record<string, string> = {}
  for (const [key, value] of Object.entries(asObject(raw))) {
    const text = asText(value)
    if (text || key.startsWith('_')) values[key] = text
  }
  return values
}

function missingList(template: FormTemplate, values: Record<string, string>, language: string) {
  const lang = toLang(language)
  return missingRequired(template, values).map((field) => ({ id: field.id, label: pick(field.labels, lang), question: questionFor(field, lang, values) }))
}

function fieldDescription(field: FormField): string {
  const options = field.options?.length ? `; options: ${field.options.map((o) => o.value).join(', ')}` : ''
  return `- ${field.id} [${field.kind}] ${field.labels.en}${options}`
}

// ---------------------------------------------------------------------------
// Scan a paper form: classify + extract values from OCR text
// ---------------------------------------------------------------------------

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
  const language = langName(toLang(asText(data.get('language'), user.preferred_language)))
  const providedKey = asText(data.get('form_key'))

  if (!text) {
    if (providedKey && isKnownTemplate(providedKey)) {
      const template = findTemplate(providedKey)
      return json({
        template: toLegacyTemplate(template),
        values: {},
        missing: missingList(template, {}, language),
        ocr_text: '',
        ocr_engine: 'none',
        form_engine: 'guided-template',
        source_url: template.source_url,
      })
    }
    if (file && typeof file !== 'string') {
      return fail(400, 'Run OCR in the browser first, then send the recognized text in the text field.')
    }
    return fail(400, 'Provide OCR text in the text field so the form can be analyzed.')
  }

  let template: FormTemplate
  if (providedKey) {
    if (!isKnownTemplate(providedKey)) return fail(400, `Unknown form_key: ${providedKey}`)
    template = findTemplate(providedKey)
  } else {
    try {
      const inferred = await chatJson<unknown>(
        env,
        'You classify scanned Indian government forms. Return JSON only: {"form_key": "<one key>"}.',
        `Available form keys: ${TEMPLATES.map((item) => `${item.key} (${item.title.en})`).join(', ')}\nOCR text:\n${text.slice(0, 12000)}`,
      )
      const key = asText(asObject(inferred).form_key ?? inferred)
      if (!isKnownTemplate(key)) return fail(422, `Could not recognise this form (${key || 'no match'}). Choose the form type manually.`)
      template = findTemplate(key)
    } catch (error) {
      return fail(503, `Form recognition is unavailable right now: ${errorDetail(error)}`)
    }
  }

  const values: Record<string, string> = {}
  try {
    const extracted = await chatJson<unknown>(
      env,
      'You extract Indian government form values from OCR text. Return JSON only as {"values":{"field_id":"value"}}. Use only the listed field ids. Dates as YYYY-MM-DD. Choice fields must use one listed option. Leave unknown fields out. Never invent personal information.',
      `Template: ${template.key}\nFields:\n${template.fields.map(fieldDescription).join('\n')}\nOCR text:\n${text.slice(0, 12000)}`,
    )
    const raw = asObject(asObject(extracted).values ?? extracted)
    for (const field of template.fields) {
      const proposed = asText(raw[field.id])
      if (!proposed) continue
      const parsed = parseAnswer(field, proposed)
      if (parsed.ok) values[field.id] = parsed.value
    }
  } catch (error) {
    console.warn('form_extract_failed', errorDetail(error))
  }

  return json({
    template: toLegacyTemplate(template),
    values,
    missing: missingList(template, values, language),
    ocr_text: text,
    ocr_engine: 'browser-ocr',
    form_engine: Object.keys(values).length ? 'ai' : 'ocr-only',
    source_url: template.source_url,
  })
}

// ---------------------------------------------------------------------------
// Voice agent turn
// ---------------------------------------------------------------------------

function lastAskedField(history: unknown[]): string | null {
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const item = asObject(history[index])
    if (asText(item.role).toLowerCase() !== 'assistant') continue
    const field = asText(item.asked_field)
    if (field) return field
  }
  return null
}

async function converse(request: Request, env: Env, user: UserRecord): Promise<Response> {
  const body = await readJson<Record<string, unknown>>(request)
  const message = asText(body.message)
  const start = body.start === true
  if (!message && !start) return fail(400, 'Message is required.')
  const lang = toLang(asText(body.language, user.preferred_language))
  const providedKey = asText(body.form_key)
  if (providedKey && !isKnownTemplate(providedKey)) return fail(400, `Unknown form_key: ${providedKey}`)
  const template = findTemplate(providedKey || undefined)
  if (body.values !== undefined && (!body.values || typeof body.values !== 'object' || Array.isArray(body.values))) {
    return fail(400, 'values must be an object of field ids to values.')
  }
  const values = readValues(body.values)
  const rawHistory = Array.isArray(body.history) ? body.history : []
  const history: HistoryItem[] = rawHistory
    .map((item) => asObject(item))
    .map((item) => ({ role: asText(item.role) === 'assistant' ? 'assistant' : 'user', text: asText(item.text) }))
    .filter((item) => item.text)
  const current = asText(body.current_field) || lastAskedField(rawHistory)

  const voice = body.voice === true
  const turn = await formTurn(env, { template, values, message, lang, current, history, start, voice })
  const currentField = turn.current ? template.fields.find((f) => f.id === turn.current) : undefined
  return json({
    // new fields
    ...turn,
    current_field: turn.current,
    input_kind: turn.inputKind,
    // fields expected by older screens
    language: langName(lang),
    field_updates: turn.updates.map((u) => ({ field: u.field, value: u.value, confidence: 1, reason: 'Validated by the form engine.' })),
    validation_issues: turn.issues,
    question: currentField && turn.question
      ? { id: currentField.id, label: pick(currentField.labels, lang), question: turn.question, asked_field: currentField.id }
      : null,
    requires_review: turn.done,
    submitted: false,
    tone: turn.emotion === 'urgent' ? 'direct' : ['worried', 'sad', 'nervous'].includes(turn.emotion) ? 'gentle' : 'warm',
  })
}

// ---------------------------------------------------------------------------
// PDFs (server fallback; the app normally builds a full multi-language PDF in the browser)
// ---------------------------------------------------------------------------

async function formPdf(request: Request, user: UserRecord): Promise<Response> {
  const body = await readJson<Record<string, unknown>>(request)
  const providedKey = asText(body.form_key)
  if (providedKey && !isKnownTemplate(providedKey)) return fail(400, `Unknown form_key: ${providedKey}`)
  const template = findTemplate(providedKey || undefined)
  const values = readValues(body.values)
  const missing = missingRequired(template, values)
  if (missing.length) {
    return fail(409, `Complete ${missing.length} fields before downloading: ${missing.map((f) => f.labels.en).join(', ')}`)
  }
  const final = formValues(template, values)
  const lines = visibleFields(template, values)
    .filter((field) => final[field.id])
    .map((field) => `${field.labels.en}: ${displayValue(field, final[field.id], 'en')}`)
  lines.push(`Source: ${template.source_url}`)
  if (user.full_name && user.full_name !== 'Guest') lines.push(`Prepared by: ${user.full_name}`)
  lines.push('DRAFT prepared with FormEase AI - verify and submit at the official office/portal.')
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
    return json({ templates: TEMPLATES.map(toLegacyTemplate) })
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
