// FormEase voice agent — one conversational turn while filling a form.
//
// Flow per turn:
//   1. Commands ("skip", "why", "go back", "change mobile") and clean answers are handled by the
//      rule engine instantly (no AI call, no quota used).
//   2. Anything messy — long sentences, several details at once, side questions, emotions,
//      broken speech-to-text — goes to the AI model, which returns structured JSON.
//   3. Every value the model proposes is re-validated by the rule engine. The engine, not the
//      model, decides the next question, so a field can never be skipped or filled with junk.
//   4. If every AI provider is down or out of free quota, the rule engine answers alone.

import type { Env } from './types'
import { chatJsonMessages, type ChatMessage } from './ai'
import { detectEmotion, mergeEmotion, type Emotion } from '../../shared/forms/emotion'
import {
  bumpTries,
  compose,
  currentFieldOf,
  deterministicTurn,
  detectCommand,
  failedAnswerTurn,
  heardDigits,
  repairCandidates,
  resolvePending,
  fieldOptions,
  findFieldByMention,
  isEmotionalAside,
  isRequired,
  isVisible,
  issueFor,
  markSkipped,
  missingRequired,
  parseFor,
  POST_OFFICES_KEY,
  questionFor,
  setValue,
  startTurn,
  whyFor,
  type TurnResult,
} from '../../shared/forms/engine'
import { langName, pick, say } from '../../shared/forms/i18n'
import { displayValue, looksLikeQuestion } from '../../shared/forms/parse'
import type { FormField, FormTemplate, Lang, ValidationIssue, Values } from '../../shared/forms/types'

export type HistoryItem = { role: string; text: string }

type ModelTurn = {
  intent?: unknown
  updates?: unknown
  reply?: unknown
  emotion?: unknown
  target_field?: unknown
}

// ---------------------------------------------------------------------------
// PIN code lookup (India Post open API, free, no key)
// ---------------------------------------------------------------------------

type PinInfo = { district: string; state: string; block: string; offices: string[] }
const pinCache = new Map<string, PinInfo | null>()

export async function lookupPin(pin: string): Promise<PinInfo | null> {
  if (pinCache.has(pin)) return pinCache.get(pin) ?? null
  try {
    const response = await fetch(`https://api.postalpincode.in/pincode/${pin}`, {
      headers: { 'User-Agent': 'FormEaseAI/2.0' },
      signal: AbortSignal.timeout(4000),
    })
    if (!response.ok) return null
    const data = (await response.json()) as Array<{ Status?: string; PostOffice?: Array<Record<string, string>> | null }>
    const offices = data?.[0]?.PostOffice ?? []
    if (data?.[0]?.Status !== 'Success' || !offices.length) {
      pinCache.set(pin, null)
      return null
    }
    const info: PinInfo = {
      district: offices[0].District ?? '',
      state: offices[0].State ?? '',
      block: offices[0].Block && offices[0].Block !== 'NA' ? offices[0].Block : '',
      offices: [...new Set(offices.map((o) => o.Name).filter(Boolean))],
    }
    pinCache.set(pin, info)
    return info
  } catch {
    return null
  }
}

async function enrichFromPin(template: FormTemplate, before: Values, after: Values, lang: Lang): Promise<{ values: Values; note: string }> {
  const pin = after.pincode
  if (!pin || pin === before.pincode || !template.fields.some((f) => f.id === 'district')) return { values: after, note: '' }
  const info = await lookupPin(pin)
  if (!info) return { values: after, note: '' }
  const values = { ...after }
  const pinChanged = Boolean(before.pincode)
  if (info.district && (pinChanged || !values.district)) values.district = info.district.toUpperCase()
  if (info.state && (pinChanged || !values.state)) values.state = info.state.toUpperCase()
  if (info.block && (pinChanged || !values.sub_district)) values.sub_district = info.block.toUpperCase()
  if (info.offices.length) {
    values[POST_OFFICES_KEY] = JSON.stringify(info.offices.map((o) => o.toUpperCase()))
    if (info.offices.length === 1 && (pinChanged || !values.post_office)) values.post_office = info.offices[0].toUpperCase()
  }
  return { values, note: say('pinFound', lang, { pin, district: info.district, state: info.state }) }
}

// ---------------------------------------------------------------------------
// When is the AI model needed?
// ---------------------------------------------------------------------------

function needsModel(field: FormField | null, message: string, values: Values, emotion: Emotion): boolean {
  const text = message.trim()
  const wordCount = text.split(/\s+/).length
  if (!field) return /\?|why|what|how|ఎందుకు|ఏమిటి|ఎలా|क्यों|क्या|कैसे/iu.test(text)
  const { command, target } = detectCommand(text)
  if (command && command !== 'change') return false
  if (command === 'change') return !target
  // "why do you need my name?" — the form already knows why it asks each question: answer instantly.
  if (/^(?:but\s+|and\s+|so\s+)?(?:why|ఎందుకు|क्यों)\b/iu.test(text) && wordCount <= 10) return false
  if (/\?/.test(text) || /^(why|what|how|which|where|when|can|should|is it|do i|ఎందుకు|ఏమిటి|ఎలా|ఏది|ఎక్కడ|క్యా|क्यों|क्या|कैसे|कौन|कहाँ)\b/iu.test(text)) return true
  const parsed = parseFor(field, text, values)
  // A clear answer is handled by the rules (instant), even if said with feeling or extra words.
  if (parsed.ok) {
    // Several details in one sentence ("Ravi Kumar and I was born in 1990"): the AI picks them all up.
    const moreDetails = wordCount > 6 && /\b(and|also|born|father|mother|husband|mobile|phone|email|address|live|living|pin)\b|మరియు|और/iu.test(text)
    return moreDetails || wordCount > 14
  }
  if (!['neutral', 'happy'].includes(emotion)) return true
  return true
}

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

// Identity numbers and contact details are never sent to an AI provider (free tiers may keep
// prompts). The model only needs to know they are filled.
const PRIVATE_KINDS = new Set<FormField['kind']>(['aadhaar', 'mobile_in', 'email', 'pan', 'ifsc', 'number'])

/** Hides long digit runs and email addresses in earlier messages before they go to the AI. */
export function redact(text: string): string {
  return text
    .replace(/[\w.%+-]+@[\w.-]+\.[a-z]{2,}/gi, '[email]')
    .replace(/\d(?:[\s-]?\d){5,}/g, (m) => `[${m.replace(/\D/g, '').length} digits]`)
}

function fieldLine(field: FormField, values: Values, current: FormField | null): string {
  const status = values[field.id]?.trim()
    ? PRIVATE_KINDS.has(field.kind) ? 'filled (hidden for privacy)' : `filled: ${values[field.id]}`
    : values[`_skip_${field.id}`] === '1'
      ? 'skipped'
      : isRequired(field, values) ? 'EMPTY (required)' : 'empty (optional)'
  const options = field.options?.length ? ` | options: ${field.options.map((o) => o.value).join(' / ')}` : ''
  const mark = current?.id === field.id ? ' <== CURRENT' : ''
  return `- ${field.id} | ${field.kind} | ${field.labels.en}${options} | ${status}${mark}`
}

function systemPrompt(template: FormTemplate, lang: Lang): string {
  const name = langName(lang)
  return `You are "FormEase Sahayak", a kind voice assistant helping a person in India fill the official "${template.title.en}" form (${template.official_form_name ?? template.source_url}).
The person may have little schooling and may speak English, Telugu, Hindi or a mix. Their words come from speech-to-text and can contain errors, filler words or number words.

The app — not you — decides the next question and validates every value. Your job is to UNDERSTAND the person and reply warmly.

Return ONE JSON object only:
{"intent": "answer" | "question" | "correction" | "skip" | "repeat" | "go_back" | "exit" | "review" | "chitchat" | "unclear",
 "updates": [{"field": "<field id>", "value": "<value>"}],
 "target_field": "<field id the person wants to change, or null>",
 "emotion": "neutral" | "happy" | "hopeful" | "calm" | "curious" | "confused" | "worried" | "nervous" | "frustrated" | "sad" | "urgent" | "angry",
 "reply": "<1-2 short sentences in ${name}>"}

Rules for "updates":
- Use only field ids from the FIELDS list. Extract EVERY value the person clearly gave in this message — also for fields other than the current one.
- Dates -> YYYY-MM-DD. Mobile, PIN, Aadhaar and account numbers -> digits only (turn spoken number words of any language into digits; "double 9" = 99).
- choice / multi fields -> use the exact option value(s) from the list (multi: comma separated). Map meaning, e.g. "naya aadhaar" -> Enrolment, "ఆడ" -> Female.
- yesno / consent -> "Yes" or "No".
- Names: if the person used English/Latin letters write the name in CAPITAL letters; if they spoke it in Telugu or Hindi, write it in English capital letters as it sounds (e.g. "లక్ష్మి" -> "LAKSHMI"). Remove Mr/Mrs/Dr/Shri/Smt.
- Never guess or invent a value. If not sure, leave it out. A person saying "I don't know" is not a value.
- Corrections of numbers: speech-to-text often drops repeated digit groups. If DIGITS ALREADY HEARD is given and the person now says only a piece ("you missed 22", "I said 22 22", "after 0322 comes 22"), rebuild the FULL number from the earlier digits plus this piece and return the full number. If you cannot rebuild it with confidence, return no update and in reply ask them to say the whole number again in small groups.

Rules for "reply" (always in ${name}, simple everyday words; English words like "PIN code", "Aadhaar", "mobile" are fine):
- If the person asked something (why is this needed, what does it mean, where do I find it, which document, fees, timings, anything): intent "question" and answer it truthfully in at most 2 sentences using the HELP and NOTES given. If you are not sure, say so and suggest checking ${template.source_url || 'the official website'}.
- If the person sounds worried, confused, frustrated, sad or in a hurry, start with one short sincere acknowledgement.
- If they simply answered, reply with an empty string or 2-4 warm words. Do NOT repeat the value and do NOT ask the next question — the app does both.
- correction / go_back: put the field they want to change in target_field. If they also gave the new value, put it in updates.
- Never ask for OTP, passwords, bank PIN or card numbers. Never say the form is submitted — the person submits it at the official centre or portal.`
}

function contextBlock(template: FormTemplate, values: Values, current: FormField | null, lang: Lang, notes: string): string {
  const visible = template.fields.filter((f) => isVisible(f, values))
  const currentBlock = current
    ? `CURRENT QUESTION: field "${current.id}" (${current.kind}) — "${questionFor(current, 'en', values)}"
HELP for current field: ${whyFor(current, template, 'en')}${heardDigits(values, current) ? `\nDIGITS ALREADY HEARD for this field in an earlier try (incomplete): ${heardDigits(values, current)}` : ''}${fieldOptions(current, values, 'en').length ? `\nAllowed values: ${fieldOptions(current, values, 'en').map((o) => o.value).join(' / ')}` : ''}`
    : 'CURRENT QUESTION: none — all questions are answered, the person is reviewing.'
  return `FORM: ${template.title.en}
REPLY LANGUAGE: ${langName(lang)}
${currentBlock}
FIELDS:
${visible.map((f) => fieldLine(f, values, current)).join('\n')}
${notes ? `NOTES (official): ${notes}` : ''}`
}

// ---------------------------------------------------------------------------
// Main turn
// ---------------------------------------------------------------------------

export type FormTurnRequest = {
  template: FormTemplate
  values: Values
  message: string
  lang: Lang
  current?: string | null
  history?: HistoryItem[]
  start?: boolean
  notes?: string
  voice?: boolean
}

export async function formTurn(env: Env, req: FormTurnRequest): Promise<TurnResult & { model: string }> {
  const { template, lang } = req
  const history = (req.history ?? []).filter((h) => h && typeof h.text === 'string').slice(-12)
  if (req.start || !req.message.trim()) return { ...startTurn(template, req.values, lang), model: 'rules' }

  const current = currentFieldOf({ template, values: req.values, current: req.current })
  const lexicon = detectEmotion(req.message, history.filter((h) => h.role === 'user').map((h) => h.text))

  const ruleTurn = async (): Promise<TurnResult & { model: string }> => {
    const turn = deterministicTurn({ template, values: req.values, message: req.message, lang, current: current?.id ?? null, history, voice: req.voice })
    const { values, note } = await enrichFromPin(template, req.values, turn.values, lang)
    if (values === turn.values) return { ...turn, model: 'rules' }
    const again = compose({ template, lang, values, emotion: turn.emotion, intent: turn.intent, acks: turn.updates.map((u) => ({ field: template.fields.find((f) => f.id === u.field)!, value: u.value })), notes: [note], updates: turn.updates, engine: 'rules' })
    return { ...again, model: 'rules' }
  }

  // "Did you mean …?" waiting for yes/no, or a missing piece that fits the digits we already heard:
  // the rule engine handles these exactly, no AI needed.
  if (current && (req.values[`_pending_${current.id}`] || repairCandidates(current, req.message, req.values).length === 1)) {
    const turn = current && req.values[`_pending_${current.id}`]
      ? resolvePending({ template, lang, values: req.values, field: current, message: req.message, emotion: lexicon, engine: 'rules' })
      : failedAnswerTurn({ template, lang, values: req.values, field: current, message: req.message, emotion: lexicon, engine: 'rules' })
    if (turn) return { ...turn, model: 'rules' }
  }
  // A spoken name is read back for a spelling check by the rules (no AI needed for that).
  if (req.voice && current?.kind === 'name' && !detectCommand(req.message).command && !looksLikeQuestion(req.message, true) && parseFor(current, req.message, req.values).ok) return ruleTurn()
  if (!needsModel(current, req.message, req.values, lexicon)) return ruleTurn()

  let model: ModelTurn
  let modelName = ''
  try {
    const messages: ChatMessage[] = [{ role: 'system', content: systemPrompt(template, lang) }]
    for (const item of history.slice(-8)) {
      messages.push({ role: item.role === 'assistant' ? 'assistant' : 'user', content: redact(item.text.slice(0, 600)) })
    }
    messages.push({
      role: 'user',
      content: `${contextBlock(template, req.values, current, lang, req.notes ?? '')}\n\nPERSON SAID: "${req.message.slice(0, 800)}"`,
    })
    // A voice conversation can't wait 10-20 s. Short replies, one fast try, then the rules answer.
    const result = await chatJsonMessages<ModelTurn>(env, messages, { maxTokens: 380, temperature: 0.2, timeoutMs: 5000, deadlineMs: 6000 })
    model = result.data && typeof result.data === 'object' ? result.data : {}
    modelName = result.model
  } catch (error) {
    console.warn('form_turn_model_failed', error instanceof Error ? error.message.slice(0, 300) : error)
    return ruleTurn()
  }

  const emotion = mergeEmotion(model.emotion, lexicon)
  const intent = typeof model.intent === 'string' ? model.intent.toLowerCase() : 'answer'
  const reply = typeof model.reply === 'string' ? model.reply.trim().slice(0, 400) : ''
  const base = { template, lang, emotion, engine: 'ai', seed: history.length }

  // --- apply proposed values, validating each one
  let values = { ...req.values }
  const acks: Array<{ field: FormField; value: string }> = []
  const updates: TurnResult['updates'] = []
  const issues: ValidationIssue[] = []
  let currentError: { field: FormField; type: string; vars?: Record<string, string | number> } | null = null
  const proposed = Array.isArray(model.updates) ? model.updates : []
  for (const raw of proposed) {
    if (!raw || typeof raw !== 'object') continue
    const item = raw as { field?: unknown; value?: unknown }
    const field = template.fields.find((f) => f.id === item.field)
    const value = typeof item.value === 'string' ? item.value : typeof item.value === 'number' ? String(item.value) : ''
    if (!field || !value.trim() || !isVisible(field, values)) continue
    let parsed = parseFor(field, value, values)
    if (!parsed.ok && field.id === current?.id) parsed = parseFor(field, req.message, values)
    if (parsed.ok) {
      values = setValue(values, field, parsed.value)
      acks.push({ field, value: parsed.value })
      updates.push({ field: field.id, value: parsed.value, display: displayValue(field, parsed.value, lang) })
    } else if (field.id === current?.id) {
      const vars = 'vars' in parsed ? parsed.vars : undefined
      currentError = { field, type: parsed.errorType, vars }
      issues.push(issueFor(field, parsed.errorType, lang, vars))
    }
  }

  const pin = await enrichFromPin(template, req.values, values, lang)
  values = pin.values
  const notes = pin.note ? [pin.note] : []
  const finishTurn = (turn: TurnResult) => ({ ...turn, model: modelName })

  if (intent === 'exit') return finishTurn(compose({ ...base, values, intent, lead: reply, exit: true, acks, updates, notes }))
  if (intent === 'repeat') return finishTurn(compose({ ...base, values, intent, forceField: current, acks, updates, notes }))
  if (intent === 'review') {
    const missing = missingRequired(template, values)
    return finishTurn(compose({ ...base, values, intent, lead: reply, acks, updates, notes, forceField: missing[0] ?? null }))
  }
  if (intent === 'correction' || intent === 'go_back') {
    const targetId = typeof model.target_field === 'string' ? model.target_field : ''
    const target = template.fields.find((f) => f.id === targetId && isVisible(f, values))
      ?? findFieldByMention(template, req.message, values)
    if (target && !updates.some((u) => u.field === target.id)) {
      return finishTurn(compose({ ...base, values, intent, lead: reply || say('backTo', lang, { label: pick(target.labels, lang) }), forceField: target, acks, updates, notes }))
    }
    return finishTurn(compose({ ...base, values, intent, lead: reply, acks, updates, notes }))
  }
  if (intent === 'skip' && current && !updates.some((u) => u.field === current.id)) {
    if (isRequired(current, values)) {
      return finishTurn(compose({ ...base, values, intent: 'skip_refused', lead: `${say('cannotSkip', lang, { label: pick(current.labels, lang) })} ${reply}`.trim(), forceField: current, notes }))
    }
    values = markSkipped(values, current)
    return finishTurn(compose({ ...base, values, intent, lead: reply || say('skipped', lang, { label: pick(current.labels, lang) }), acks, updates, notes }))
  }

  const answeredCurrent = current ? updates.some((u) => u.field === current.id) : false
  if (intent === 'question' || intent === 'chitchat') {
    const lead = reply ? `${reply}${current && !answeredCurrent ? ` ${say('sideQuestionBack', lang)}` : ''}` : ''
    return finishTurn(compose({ ...base, values, intent, lead, acks, updates, notes, forceField: answeredCurrent ? null : current }))
  }

  // plain answer / unclear
  if (current && !answeredCurrent) {
    if (!currentError) {
      // the model found nothing usable; let the rule parser explain what is wrong
      const parsed = parseFor(current, req.message, values)
      if (parsed.ok) {
        values = setValue(values, current, parsed.value)
        acks.push({ field: current, value: parsed.value })
        updates.push({ field: current.id, value: parsed.value, display: displayValue(current, parsed.value, lang) })
        return finishTurn(compose({ ...base, values, intent: 'provide_field', lead: reply, acks, updates, notes }))
      }
      if (!updates.length && isEmotionalAside(emotion, req.message)) {
        return finishTurn(compose({ ...base, values, intent: 'emotion', lead: reply, explain: emotion === 'confused' ? current : null, forceField: current, notes }))
      }
      const vars = 'vars' in parsed ? parsed.vars : undefined
      currentError = updates.length ? null : { field: current, type: intent === 'unclear' ? 'empty' : parsed.errorType, vars }
      if (currentError) issues.push(issueFor(current, currentError.type, lang, vars))
    }
    if (currentError) {
      const lead = intent === 'unclear' && !reply ? say('didNotCatch', lang) : reply
      if (!updates.length) {
        // shared failure path: shows the digits heard, rebuilds partly heard numbers, counts retries
        return finishTurn(failedAnswerTurn({ template, lang, values, field: current, message: req.message, emotion, engine: 'ai', seed: history.length, lead, notes }))
      }
      values = bumpTries(values, current)
      return finishTurn(compose({ ...base, values, intent: 'invalid', lead, acks, updates, notes, issues, error: currentError }))
    }
  }
  return finishTurn(compose({ ...base, values, intent: 'provide_field', lead: reply, acks, updates, notes, issues }))
}
