// The form-filling state machine. It decides WHICH question comes next and validates every
// answer. The AI model (when available) only helps to understand messy answers and to talk
// naturally — it can never skip a required field or write an invalid value.

import { detectEmotion, type Emotion } from './emotion'
import { empathy, errorText, paceFor, pick, say } from './i18n'
import { displayValue, matchOptions, parseAnswer, parseYesNo, simplify, speakableValue } from './parse'
import type { FieldCondition, FieldOption, FormField, FormTemplate, Lang, ValidationIssue, Values } from './types'

export const META_PREFIX = '_'
const SKIP = (id: string) => `_skip_${id}`
const TRIES = (id: string) => `_tries_${id}`
export const POST_OFFICES_KEY = '_post_offices'

export type Progress = { filled: number; total: number; percent: number }
export type ChoiceOption = { value: string; label: string }

export type TurnResult = {
  intent: string
  values: Values
  updates: Array<{ field: string; value: string; display: string }>
  issues: ValidationIssue[]
  current: string | null
  text: string // shown on screen
  speech: string // spoken by TTS (digits spaced out, no symbols)
  question: string | null
  done: boolean
  exit: boolean
  emotion: Emotion
  pace: number
  progress: Progress
  options: ChoiceOption[]
  inputKind: FormField['kind'] | null
  engine: string
}

// ---------------------------------------------------------------------------
// Visibility / progress
// ---------------------------------------------------------------------------

function conditionHolds(c: FieldCondition, values: Values): boolean {
  const value = values[c.field] ?? ''
  if (c.notEmpty) return Boolean(value)
  if (c.includes !== undefined) return value.split(/\s*,\s*/).includes(c.includes)
  if (c.notEquals !== undefined) return value !== c.notEquals
  if (c.equals !== undefined) return Array.isArray(c.equals) ? c.equals.includes(value) : value === c.equals
  return true
}

export function isVisible(field: FormField, values: Values): boolean {
  const all = field.when ? (Array.isArray(field.when) ? field.when : [field.when]) : []
  if (!all.every((c) => conditionHolds(c, values))) return false
  if (field.whenAny?.length && !field.whenAny.some((c) => conditionHolds(c, values))) return false
  return true
}

export function isRequired(field: FormField, values: Values): boolean {
  if (field.requiredWhen?.some((c) => conditionHolds(c, values))) return true
  return !field.optional
}

export function visibleFields(template: FormTemplate, values: Values): FormField[] {
  return template.fields.filter((f) => isVisible(f, values))
}

function isSettled(field: FormField, values: Values): boolean {
  if (values[field.id]?.trim()) return true
  return !isRequired(field, values) && values[SKIP(field.id)] === '1'
}

export function nextField(template: FormTemplate, values: Values): FormField | null {
  return visibleFields(template, values).find((f) => !isSettled(f, values)) ?? null
}

export function progressOf(template: FormTemplate, values: Values): Progress {
  const fields = visibleFields(template, values)
  const filled = fields.filter((f) => isSettled(f, values)).length
  return { filled, total: fields.length, percent: fields.length ? Math.round((filled * 100) / fields.length) : 100 }
}

export function missingRequired(template: FormTemplate, values: Values): FormField[] {
  return visibleFields(template, values).filter((f) => isRequired(f, values) && !values[f.id]?.trim())
}

/** Values that belong on the final form (hidden branches and meta keys removed). */
export function formValues(template: FormTemplate, values: Values): Values {
  const out: Values = {}
  for (const f of visibleFields(template, values)) if (values[f.id]?.trim()) out[f.id] = values[f.id]
  return out
}

// ---------------------------------------------------------------------------
// Questions
// ---------------------------------------------------------------------------

export function fieldOptions(field: FormField, values: Values, lang: Lang): ChoiceOption[] {
  if (field.id === 'post_office') {
    const offices = postOffices(values)
    if (offices.length) return offices.map((o) => ({ value: o, label: o }))
  }
  if (field.kind === 'yesno' || field.kind === 'consent') {
    return [
      { value: 'Yes', label: lang === 'te' ? 'అవును' : lang === 'hi' ? 'हाँ' : 'Yes' },
      { value: 'No', label: lang === 'te' ? 'కాదు' : lang === 'hi' ? 'नहीं' : 'No' },
    ]
  }
  return (field.options ?? []).map((o) => ({ value: o.value, label: pick(o.labels, lang) || o.value }))
}

function listOr(items: string[], lang: Lang): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} ${say('or', lang)} ${items[items.length - 1]}`
}

export function postOffices(values: Values): string[] {
  try {
    const list = JSON.parse(values[POST_OFFICES_KEY] || '[]')
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string').slice(0, 12) : []
  } catch {
    return []
  }
}

export function questionFor(field: FormField, lang: Lang, values: Values = {}): string {
  let q = pick(field.questions, lang) || say('askGeneric', lang, { label: pick(field.labels, lang) })
  const options = fieldOptions(field, values, lang)
  if (field.kind === 'choice' && options.length && options.length <= 6 && !field.questions) {
    q += ` ${say('choiceHint', lang, { options: listOr(options.map((o) => o.label), lang) })}`
  }
  if (field.id === 'post_office' && options.length) {
    q += ` ${say('choiceHint', lang, { options: listOr(options.slice(0, 6).map((o) => o.label), lang) })}`
  }
  if (!isRequired(field, values) && !/skip|వదిలే|छोड़/i.test(q)) q += ` ${say('optionalHint', lang)}`
  return q
}

export function whyFor(field: FormField, template: FormTemplate, lang: Lang): string {
  const why = pick(field.why, lang) || say('whyFallback', lang, { form: pick(template.title, lang), label: pick(field.labels, lang) })
  const example = pick(field.example, lang)
  return example ? `${why} ${say('example', lang, { example })}` : why
}

// ---------------------------------------------------------------------------
// Commands spoken by the user
// ---------------------------------------------------------------------------

export type Command = 'skip' | 'back' | 'change' | 'why' | 'repeat' | 'exit' | 'review' | null

const COMMANDS: Array<[Exclude<Command, null>, RegExp]> = [
  ['exit', /^(stop|exit|quit|cancel|close|later|stop (the )?form|cancel (the )?form|i will do (it )?later|not now|ఆపు|ఆపేయి|ఆపండి|తర్వాత|తరువాత చేస్తా|रुको|रोको|बंद करो|बाद में|अभी नहीं)$/u],
  ['skip', /^(skip|skip it|skip this|next|next question|pass|not applicable|na|n a|none|nothing|i don'?t have (it|one|any)?|dont have|no i don'?t have|don'?t have|not available|వదిలేయి|వదిలెయ్|వదిలేయండి|స్కిప్|లేదు నా దగ్గర లేదు|నా దగ్గర లేదు|తర్వాతి ప్రశ్న|छोड़ो|छोड़ दो|छोड़िए|स्किप|मेरे पास नहीं है|नहीं है|अगला|अगला सवाल)$/u],
  ['back', /^(back|go back|previous|previous question|undo|one step back|వెనక్కి|వెనక్కు|ముందు ప్రశ్న|पीछे|पीछे जाओ|पिछला|पिछला सवाल)$/u],
  ['why', /^(why|why\?|why do you need (this|it|that)|why is (this|it) needed|what is (this|that)|what does (this|that|it) mean|meaning|explain|explain (this|it)|i don'?t understand|what|help|ఎందుకు|ఎందుకు కావాలి|అంటే ఏమిటి|అర్థం కాలేదు|వివరించు|సహాయం|क्यों|क्यों चाहिए|इसका मतलब|मतलब|समझ नहीं आया|समझाओ|मदद)$/u],
  ['repeat', /^(repeat|repeat (that|it|please)|again|say (that )?again|pardon|sorry\??|come again|మళ్ళీ|మళ్లీ చెప్పు|మళ్ళీ చెప్పండి|फिर से|दोबारा|फिर से बोलो)$/u],
  ['review', /^(review|summary|show (me )?(all|everything)|download|download (the )?pdf|finish|done|submit|i am done|that'?s all|సారాంశం|డౌన్‌లోడ్|పూర్తి|అయిపోయింది|डाउनलोड|हो गया|ख़त्म|सारांश)$/u],
]

const CHANGE_RE = /^(change|edit|correct|fix|update|wrong|that'?s wrong|that is wrong|it'?s wrong|no that'?s wrong|మార్చు|మార్చండి|తప్పు|సరిచేయి|बदलो|बदलना है|गलत|गलत है|ठीक करो|सुधारो)\b/u

export function detectCommand(message: string): { command: Command; target?: string } {
  const text = simplify(message).replace(/\b(please|pls|plz|sir|madam|అండి|జీ|जी|कृपया)\b/gu, '').replace(/\s+/g, ' ').trim()
  if (!text) return { command: null }
  for (const [command, re] of COMMANDS) if (re.test(text)) return { command }
  const change = CHANGE_RE.exec(text)
  if (change) {
    const rest = text.slice(change[0].length).trim().replace(/^(my|the|నా|मेरा|मेरी)\s+/u, '').trim()
    return { command: 'change', target: rest }
  }
  // "change my mobile number" in Telugu/Hindi word order: "మొబైల్ నంబర్ మార్చు", "मोबाइल नंबर बदलो"
  const tail = /^(.+?)\s+(మార్చు|మార్చండి|తప్పు|बदलो|बदलना है|गलत है|ठीक करो)$/u.exec(text)
  if (tail) return { command: 'change', target: tail[1] }
  return { command: null }
}

export function findFieldByMention(template: FormTemplate, text: string, values: Values): FormField | null {
  const t = simplify(text)
  if (!t) return null
  let best: { field: FormField; score: number } | null = null
  for (const field of visibleFields(template, values)) {
    const names = [field.id.replace(/_/g, ' '), field.labels.en, field.labels.te, field.labels.hi].map(simplify)
    for (const n of names) {
      if (!n) continue
      const hit = t.includes(n) || n.includes(t) || n.split(' ').filter((w) => w.length > 2 && t.includes(w)).length >= 1
      if (hit) {
        const score = t.includes(n) ? n.length + 100 : n.split(' ').filter((w) => w.length > 2 && t.includes(w)).join('').length
        if (!best || score > best.score) best = { field, score }
      }
    }
  }
  return best?.field ?? null
}

// ---------------------------------------------------------------------------
// Answer parsing with form-specific context
// ---------------------------------------------------------------------------

export function parseFor(field: FormField, raw: string, values: Values) {
  if (field.id === 'post_office') {
    const offices = postOffices(values)
    if (offices.length) {
      const opts: FieldOption[] = offices.map((o) => ({ value: o, labels: { en: o, te: o, hi: o } }))
      const hit = matchOptions(raw, opts)
      if (hit.length === 1) return { ok: true as const, value: hit[0].value }
    }
  }
  return parseAnswer(field, raw)
}

// ---------------------------------------------------------------------------
// Composing what the agent says
// ---------------------------------------------------------------------------

export type ComposeInput = {
  template: FormTemplate
  lang: Lang
  values: Values
  emotion: Emotion
  intent: string
  lead?: string // free text from the model (answer to a side question, warm remark)
  leadSpeech?: string
  acks?: Array<{ field: FormField; value: string }>
  notes?: string[] // extra lines such as PIN lookup results
  error?: { field: FormField; type: string; vars?: Record<string, string | number> } | null
  explain?: FormField | null
  forceField?: FormField | null // ask this field next (change / back / retry)
  updates?: TurnResult['updates']
  issues?: ValidationIssue[]
  exit?: boolean
  engine: string
  seed?: number
}

export function compose(input: ComposeInput): TurnResult {
  const { template, lang, values, emotion } = input
  const textParts: string[] = []
  const speechParts: string[] = []
  const push = (text: string, speech = text) => {
    if (!text) return
    textParts.push(text)
    speechParts.push(speech)
  }

  const opener = empathy(emotion, lang, input.seed ?? 0)
  if (opener && !input.lead) push(opener)
  if (input.lead) push(input.lead, input.leadSpeech ?? input.lead)

  for (const ack of input.acks ?? []) {
    if (ack.field.confirm) {
      const label = pick(ack.field.labels, lang)
      push(
        `${say('noted', lang, { label, value: displayValue(ack.field, ack.value, lang) })} ${say('changeHint', lang)}`,
        `${say('noted', lang, { label, value: speakableValue(ack.field, ack.value, lang) })} ${say('changeHint', lang)}`,
      )
    }
  }
  for (const ack of input.acks ?? []) {
    if (!ack.field.confirm) push(say('notedShort', lang, { value: displayValue(ack.field, ack.value, lang) }), say('notedShort', lang, { value: speakableValue(ack.field, ack.value, lang) }))
  }
  for (const note of input.notes ?? []) push(note)

  if (input.exit) {
    push(say('exit', lang))
    return finish(input, textParts, speechParts, null, false, true)
  }

  if (input.error) {
    const { field, type, vars } = input.error
    push(errorText(type, lang, { ...vars, options: listOr(fieldOptions(field, values, lang).map((o) => o.label), lang) }))
    const tries = Number(values[TRIES(field.id)] ?? '0')
    if (tries >= 2) push(say('offerTyping', lang))
    if (tries >= 1 || emotion === 'confused') {
      const example = pick(field.example, lang)
      if (example) push(say('example', lang, { example }))
    }
  }

  if (input.explain) push(whyFor(input.explain, template, lang))

  const target = input.forceField ?? (input.error ? input.error.field : null) ?? nextField(template, values)
  if (!target) {
    push(say('review', lang))
    return finish(input, textParts, speechParts, null, true, false)
  }
  const question = questionFor(target, lang, values)
  const current = values[target.id]
  if (input.forceField && current) {
    const shown = displayValue(target, current, lang)
    push(`${question} (${lang === 'te' ? 'ఇప్పుడు' : lang === 'hi' ? 'अभी' : 'Now'}: ${shown})`, question)
  } else {
    push(question)
  }
  return finish(input, textParts, speechParts, target, false, false, question)
}

function finish(
  input: ComposeInput,
  textParts: string[],
  speechParts: string[],
  target: FormField | null,
  done: boolean,
  exit: boolean,
  question: string | null = null,
): TurnResult {
  const { template, lang, values } = input
  return {
    intent: input.intent,
    values,
    updates: input.updates ?? [],
    issues: input.issues ?? [],
    current: target?.id ?? null,
    text: textParts.join(' ').replace(/\s+/g, ' ').trim(),
    speech: speechParts.join(' ').replace(/[*_#`]/g, '').replace(/\s+/g, ' ').trim(),
    question,
    done,
    exit,
    emotion: input.emotion,
    pace: paceFor(input.emotion),
    progress: progressOf(template, values),
    options: target ? fieldOptions(target, values, lang) : [],
    inputKind: target?.kind ?? null,
    engine: input.engine,
  }
}

// ---------------------------------------------------------------------------
// Applying values
// ---------------------------------------------------------------------------

const SUPPORT_EMOTIONS: Emotion[] = ['worried', 'nervous', 'sad', 'frustrated', 'angry', 'confused', 'urgent']

/** True when the message expresses a feeling rather than attempting an answer. */
export function isEmotionalAside(emotion: Emotion, message: string): boolean {
  return SUPPORT_EMOTIONS.includes(emotion) && message.trim().split(/\s+/).length >= 3
}

export function setValue(values: Values, field: FormField, value: string): Values {
  const next = { ...values, [field.id]: value }
  delete next[SKIP(field.id)]
  delete next[TRIES(field.id)]
  if (field.id === 'pincode' && values.pincode && values.pincode !== value) {
    // a new PIN means the old auto-filled place names may be wrong
    delete next[POST_OFFICES_KEY]
  }
  return next
}

export function markSkipped(values: Values, field: FormField): Values {
  return { ...values, [field.id]: '', [SKIP(field.id)]: '1' }
}

export function bumpTries(values: Values, field: FormField): Values {
  return { ...values, [TRIES(field.id)]: String(Number(values[TRIES(field.id)] ?? '0') + 1) }
}

export function issueFor(field: FormField, type: string, lang: Lang, vars: Record<string, string | number> = {}): ValidationIssue {
  return { field: field.id, label: pick(field.labels, lang), type, message: errorText(type, lang, vars) }
}

function previousField(template: FormTemplate, values: Values, current: FormField | null): FormField | null {
  const fields = visibleFields(template, values)
  const index = current ? fields.findIndex((f) => f.id === current.id) : fields.length
  for (let i = (index < 0 ? fields.length : index) - 1; i >= 0; i -= 1) {
    if (isSettled(fields[i], values)) return fields[i]
  }
  return null
}

// ---------------------------------------------------------------------------
// One full turn without any AI model
// ---------------------------------------------------------------------------

export type TurnInput = {
  template: FormTemplate
  values: Values
  message: string
  lang: Lang
  current?: string | null
  history?: Array<{ role: string; text: string }>
  start?: boolean
}

export function currentFieldOf(input: Pick<TurnInput, 'template' | 'values' | 'current'>): FormField | null {
  const byId = input.current ? input.template.fields.find((f) => f.id === input.current) : null
  if (byId && isVisible(byId, input.values)) return byId
  return nextField(input.template, input.values)
}

export function startTurn(template: FormTemplate, values: Values, lang: Lang): TurnResult {
  const intro = `${say('start', lang, { form: pick(template.title, lang) })}`
  return compose({ template, lang, values, emotion: 'neutral', intent: 'start', lead: intro, engine: 'rules' })
}

export function deterministicTurn(input: TurnInput): TurnResult {
  const { template, lang } = input
  let values = { ...input.values }
  const previousUser = (input.history ?? []).filter((h) => h.role === 'user').map((h) => h.text)
  const emotion = detectEmotion(input.message, previousUser)
  const field = currentFieldOf({ template, values, current: input.current })
  const base = { template, lang, emotion, engine: 'rules', seed: previousUser.length }

  if (input.start || !input.message.trim()) return startTurn(template, values, lang)

  const { command, target } = detectCommand(input.message)
  if (command === 'exit') return compose({ ...base, values, intent: 'exit', exit: true })
  if (command === 'repeat') return compose({ ...base, values, intent: 'repeat', forceField: field })
  if (command === 'review') {
    const missing = missingRequired(template, values)
    if (!missing.length) return compose({ ...base, values, intent: 'review' })
    return compose({ ...base, values, intent: 'review', forceField: missing[0] })
  }
  if (command === 'why' && field) return compose({ ...base, values, intent: 'explain', explain: field, forceField: field })
  if (command === 'back') {
    const prev = previousField(template, values, field)
    if (!prev) return compose({ ...base, values, intent: 'back', lead: say('nothingToGoBack', lang), forceField: field })
    return compose({ ...base, values, intent: 'back', lead: say('backTo', lang, { label: pick(prev.labels, lang) }), forceField: prev })
  }
  if (command === 'change') {
    const wanted = target ? findFieldByMention(template, target, values) : previousField(template, values, field)
    if (wanted) return compose({ ...base, values, intent: 'change', lead: say('backTo', lang, { label: pick(wanted.labels, lang) }), forceField: wanted })
  }
  if (!field) return compose({ ...base, values, intent: 'review' })
  const saysNo = field.kind !== 'yesno' && field.kind !== 'consent' && field.kind !== 'choice' &&
    input.message.trim().split(/\s+/).length <= 4 && parseYesNo(input.message) === 'No'
  if ((command === 'skip' || saysNo) && field.kind !== 'yesno' && field.kind !== 'consent') {
    if (isRequired(field, values)) {
      return compose({ ...base, values, intent: 'skip_refused', lead: `${say('cannotSkip', lang, { label: pick(field.labels, lang) })} ${whyFor(field, template, lang)}`, forceField: field })
    }
    values = markSkipped(values, field)
    return compose({ ...base, values, intent: 'skip', lead: say('skipped', lang, { label: pick(field.labels, lang) }) })
  }

  const parsed = parseFor(field, input.message, values)
  if (parsed.ok) {
    values = setValue(values, field, parsed.value)
    return compose({
      ...base,
      values,
      intent: 'provide_field',
      acks: [{ field, value: parsed.value }],
      updates: [{ field: field.id, value: parsed.value, display: displayValue(field, parsed.value, lang) }],
    })
  }
  if (isEmotionalAside(emotion, input.message)) {
    // "I'm scared I'll get it wrong" is a feeling, not a wrong answer: reassure and ask again.
    return compose({ ...base, values, intent: 'emotion', explain: emotion === 'confused' ? field : null, forceField: field })
  }
  values = bumpTries(values, field)
  const vars = 'vars' in parsed ? parsed.vars : undefined
  return compose({
    ...base,
    values,
    intent: 'invalid',
    error: { field, type: parsed.errorType, vars },
    issues: [issueFor(field, parsed.errorType, lang, vars)],
  })
}
