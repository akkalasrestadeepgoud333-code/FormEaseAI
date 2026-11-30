// The form-filling state machine. It decides WHICH question comes next and validates every
// answer. The AI model (when available) only helps to understand messy answers and to talk
// naturally — it can never skip a required field or write an invalid value.

import { detectEmotion, type Emotion } from './emotion'
import { empathy, errorText, paceFor, pick, say } from './i18n'
import { digitsFrom, displayValue, looksLikeQuestion, matchOptions, parseAnswer, parseDateValue, parseEmail, parseYesNo, simplify, speakableValue } from './parse'
import type { FieldCondition, FieldOption, FormField, FormTemplate, Lang, ValidationIssue, Values } from './types'

export const META_PREFIX = '_'
const SKIP = (id: string) => `_skip_${id}`
const TRIES = (id: string) => `_tries_${id}`
const HEARD = (id: string) => `_heard_${id}`
const PENDING = (id: string) => `_pending_${id}`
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
  if (field.kind === 'yesno' || field.kind === 'consent' || values[PENDING(field.id)]) {
    return [
      { value: 'Yes', label: lang === 'te' ? 'అవును' : lang === 'hi' ? 'हाँ' : 'Yes' },
      { value: 'No', label: lang === 'te' ? 'కాదు' : lang === 'hi' ? 'नहीं' : 'No' },
    ]
  }
  if (field.id === 'post_office') {
    const offices = postOffices(values)
    if (offices.length) return offices.map((o) => ({ value: o, label: o }))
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

/** Target words meaning "the question we are on / just answered". */
export const THIS_TARGET = '__this__'
export const FIRST_TARGET = '__first__'

const POLITE_LEAD = /^(?:(?:can|could|would|will) you(?: please)?|can we|could we|can i|may i|please|kindly|i want to|i wanted to|i want|i wanted|i wanna|i would like to|i'?d like to|i need to|i have to|let'?s|let me|we need to|ok(?:ay)?|so|now|actually|hey|hello|hi|no|wait|sorry)\s+/u

const NAV_VERB = /\b(go|move|take me|take us|jump|come|return|get|switch|navigate|bring me|shift|back)\b|వెళ్ళు|వెళ్లు|వెళ్దాం|వెళ్ళండి|వెళ్లండి|తీసుకెళ్ళు|జాओ|जाओ|चलो|चलिए|ले चलो|जाना/u
const FIRST_WORDS_NAV = /\b(first|1st|starting|start|beginning|top)\b|మొదటి|మొదటికి|మొదట్లో|पहले|पहला|शुरू|शुरुआत/u
const FIRST_DIRECT = /\b(first|1st) (question|step|field|page|one)\b|\b(start|begin) (again|over|from (the )?(beginning|start|first|scratch))\b|\bfrom the (beginning|start|top)\b|\brestart\b|మొదటి ప్రశ్న|మొదటి నుం(డి|చి)|మళ్ళీ మొదటి|पहले सवाल|पहला सवाल|शुरू से|शुरुआत से|फिर से शुरू/u
const THIS_WORDS = /^(this|that|it|this one|that one|this field|that field|this question|that question|this answer|that answer|this detail|the answer|the field|answer|field|value|last answer|previous answer|ఇది|ఈ ఫీల్డ్|దీన్ని|ఈ వివరం|ఈ సమాధానం|ఇది కూడా|इसे|यह|ये|इस|इसको|ये वाला|यह फ़ील्ड|यह जवाब)$/u
const CHANGE_ANYWHERE = /\b(change|edit|correct|fix|update|modify|redo|re ?enter|re ?do|alter)\b\s*(.*)$/u

function cleanTarget(rest: string): string {
  return rest
    .replace(/^(to|it to|in|of)\s+/u, '')
    .replace(/^(my|the|our|this|that|నా|మా|मेरा|मेरी|मेरे)\s+/u, '')
    .replace(/\s+(please|again|now|once|field|question|answer|details?|value|entry)$/u, '')
    .trim()
}

export function detectCommand(message: string): { command: Command; target?: string } {
  let text = simplify(message).replace(/\b(please|pls|plz|sir|madam|అండి|జీ|जी|कृपया)\b/gu, '').replace(/\s+/g, ' ').trim()
  if (!text) return { command: null }
  for (const [command, re] of COMMANDS) if (re.test(text)) return { command }
  for (let i = 0; i < 4; i += 1) {
    const next = text.replace(POLITE_LEAD, '').trim()
    if (next === text) break
    text = next
  }
  if (!text) return { command: null }
  for (const [command, re] of COMMANDS) if (re.test(text)) return { command }

  // "why do you need my name for this?" — explain why this question is asked
  if (/^(?:but |and |so )?(?:why|ఎందుకు|क्यों)\b/u.test(text) && text.split(' ').length <= 10 && !/\b(change|edit|go|move)\b/.test(text)) return { command: 'why' }

  // "go back to the first question", "start again from the beginning", "మొదటి ప్రశ్నకు వెళ్ళు"
  if (FIRST_DIRECT.test(text) || (NAV_VERB.test(text) && FIRST_WORDS_NAV.test(text))) return { command: 'change', target: FIRST_TARGET }

  // "go back", "move back to the previous question"
  if (/^(go|move|step|come|get) back( to (the )?(previous|last|earlier)( question| one| step)?)?$/u.test(text) ||
      /^(previous|last|earlier) (question|one|step)$/u.test(text)) return { command: 'back' }

  // "change this field", "I want to change my address", "edit the village name"
  const saysCorrect = /\b(is|s|all|yes|yeah|looks|seems|that'?s|thats|its|it'?s|this is|absolutely|perfectly)\s+correct\b|^correct$/u.test(text)
  const change = saysCorrect ? null : CHANGE_RE.exec(text) ?? CHANGE_ANYWHERE.exec(text)
  if (change) {
    const rest = cleanTarget(text.slice(change.index + change[0].length - (change[2]?.length ?? 0)).trim())
    if (!rest || THIS_WORDS.test(rest)) return { command: 'change', target: THIS_TARGET }
    return { command: 'change', target: rest }
  }
  // "go to the mobile number question", "take me back to address"
  const goTo = /^(?:go|move|take me|jump|come|return|get|switch|bring me)(?: back)? to (?:the )?(.+?)(?: question| field| part| section)?$/u.exec(text)
  if (goTo) return { command: 'change', target: cleanTarget(goTo[1]) }
  // "change my mobile number" in Telugu/Hindi word order: "మొబైల్ నంబర్ మార్చు", "मोबाइल नंबर बदलो"
  const tail = /^(.+?)\s+(మార్చు|మార్చండి|మార్చాలి|మార్చాలనుకుంటున్నాను|తప్పు|సరిచేయండి|बदलो|बदलना है|बदलना चाहता हूँ|बदलना चाहती हूँ|बदल दो|गलत है|ठीक करो|सुधारो)$/u.exec(text)
  if (tail) {
    const target = cleanTarget(tail[1])
    return { command: 'change', target: THIS_WORDS.test(target) ? THIS_TARGET : target }
  }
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
  return parseAnswer(field, raw, knownPlacesOf(values))
}

/** Places already known for this person (from their PIN code), checked before the general list. */
function knownPlacesOf(values: Values): string[] {
  const fromPin = ['district', 'state', 'sub_district', 'village_town_city'].map((id) => values[id]).filter(Boolean)
  return [...postOffices(values), ...fromPin]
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
  skipQuestion?: boolean // the lead already asks something (e.g. "is that right?")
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
    const options = listOr(fieldOptions(field, values, lang).map((o) => o.label), lang)
    const spokenHeard = typeof vars?.digits === 'string' ? vars.digits.split('').join(' ') : vars?.heard ?? ''
    push(errorText(type, lang, { ...vars, options }), errorText(type, lang, { ...vars, heard: spokenHeard, options }))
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
  if (input.skipQuestion) {
    return finish(input, textParts, speechParts, target, false, false, null)
  }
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

// ---------------------------------------------------------------------------
// Repairing numbers across turns
//
// Speech-to-text often drops a repeated group ("630322 22 96" heard as "63032296"). When the
// person then says only the missing part ("I said 22 22" / "you missed 22"), we combine it with
// what we heard before instead of throwing the first attempt away, and ask them to confirm.
// ---------------------------------------------------------------------------

const NUMBER_LENGTH: Partial<Record<FormField['kind'], number>> = { mobile_in: 10, aadhaar: 12, pincode: 6 }

export function heardDigits(values: Values, field: FormField): string {
  return values[HEARD(field.id)] ?? ''
}

const ORDINALS: Record<string, number> = {
  first: 1, '1st': 1, second: 2, '2nd': 2, third: 3, '3rd': 3, fourth: 4, '4th': 4, fifth: 5, '5th': 5,
  sixth: 6, '6th': 6, seventh: 7, '7th': 7, eighth: 8, '8th': 8, ninth: 9, '9th': 9, tenth: 10, '10th': 10,
  eleventh: 11, '11th': 11, twelfth: 12, '12th': 12, thirteenth: 13, '13th': 13,
}
const REMOVE_WORDS = /\b(remove|delete|drop|erase|cut|take out|takeout|minus|without|hatao|hata do|hatado|nikalo|nikal do|teeseyi|teesey)\b|తీసే|తీసివే|తొలగించ|హటా|हटा|निकाल|मिटा|काट/u
const ADD_WORDS = /\b(add|put|insert|append|plus|jodo|jod do)\b|కలుప|చేర్చ|జోడించ|जोड़|जोड|लगा/u
const CHANGE_WORDS = /\b(change|replace|make|should be|instead of|not)\b|మార్చ|बदल/u
const LAST_WORDS = /\b(last|final|end|ending|aakhri|akhri|last wala)\b|చివర|ఆఖర|आखिरी|अंतिम|आख़िरी|अंत/u
const FIRST_WORDS = /\b(first|starting|start|beginning|front|pehla|pehle)\b|మొదట|ముందు|पहला|पहले|शुरू/u
const EXTRA_WORDS = /\b(extra|additional|one more|repeated|double|twice)\b|ఎక్కువ|అదనపు|ज़्यादा|ज्यादा|फालतू|एक्स्ट्रा/u

function positionFrom(text: string): number | null {
  for (const [word, n] of Object.entries(ORDINALS)) if (new RegExp(`\\b${word}\\b`).test(text)) return n
  const numbered = /\b(?:digit|number|position|place)\s*(?:no\.?|number)?\s*(\d{1,2})\b|\b(\d{1,2})(?:st|nd|rd|th)\b/.exec(text)
  if (numbered) return Number(numbered[1] ?? numbered[2])
  return null
}

/**
 * Applies a spoken edit to the digits heard last time: "remove the last digit",
 * "delete the extra 4", "remove the 5th digit", "add 7 at the end", "change the last digit to 3".
 * Returns the edited number, or null when the message is not an edit of the heard digits.
 */
export function editHeardDigits(prev: string, message: string): string | null {
  if (!prev) return null
  const text = simplify(message)
  const isFirst = FIRST_WORDS.test(text) && !LAST_WORDS.test(text)
  const isLast = LAST_WORDS.test(text)
  const ordinalSaid = Object.keys(ORDINALS).some((word) => word !== 'first' && new RegExp(`\\b${word}\\b`).test(text))
  // "digit 5" names a position only when no first/last/ordinal word already does.
  const position = isFirst || isLast ? null : positionFrom(text)
  let spoken = message.replace(/\b\d{1,2}(?:st|nd|rd|th)\b/gi, ' ')
  if (!isFirst && !isLast && !ordinalSaid) spoken = spoken.replace(/\b(?:digit|position)\s+(?:no\.?\s*)?\d{1,2}\b/gi, ' ')
  // "remove one 2" / "an extra 4": the "one" means a single copy, not the digit 1
  spoken = spoken.replace(/\b(?:one|a|an)\s+(?=(?:extra\s+)?(?:\d|zero|one|two|three|four|five|six|seven|eight|nine)\b)/gi, ' ')
  const digitWords = digitsFrom(spoken)
  const count = (() => {
    const m = /\b(?:last|first|final|starting)\s+(two|three|2|3)\b|\b(two|three|2|3)\s+(?:digits|numbers)\b/.exec(text)
    const word = m?.[1] ?? m?.[2]
    return word === 'two' || word === '2' ? 2 : word === 'three' || word === '3' ? 3 : 1
  })()

  if (REMOVE_WORDS.test(text)) {
    if (isLast) return prev.slice(0, prev.length - count)
    if (isFirst) return prev.slice(count)
    if (position && position <= prev.length) return prev.slice(0, position - 1) + prev.slice(position)
    if (digitWords.length === 1) {
      // "remove the extra 4" / "there is one 2 too many": drop one copy of a repeated digit
      const d = digitWords
      const repeat = prev.indexOf(d + d)
      if (repeat >= 0) return prev.slice(0, repeat) + prev.slice(repeat + 1)
      if (prev.split(d).length === 2 || EXTRA_WORDS.test(text)) {
        const at = prev.indexOf(d)
        if (at >= 0 && prev.split(d).length === 2) return prev.slice(0, at) + prev.slice(at + 1)
      }
    }
    return null
  }
  if (ADD_WORDS.test(text) && digitWords) {
    if (isFirst) return digitWords + prev
    if (isLast || /\b(end|after)\b/.test(text)) return prev + digitWords
    return null
  }
  if (CHANGE_WORDS.test(text) && digitWords.length >= 1) {
    const to = /\b(?:to|into|as|with|should be)\s+(\S+)\s*$/.exec(text)
    const newDigit = to ? digitsFrom(to[1]) : digitWords.slice(-1)
    if (newDigit.length !== 1) return null
    const at = isLast ? prev.length : isFirst ? 1 : position
    if (at && at <= prev.length) return prev.slice(0, at - 1) + newDigit + prev.slice(at)
    // "replace 5 with 6" — only when 5 appears once
    if (digitWords.length === 2) {
      const [from] = digitWords
      if (prev.split(from).length === 2) return prev.replace(from, digitWords[1])
    }
  }
  return null
}

export function repairCandidates(field: FormField, message: string, values: Values): string[] {
  const target = NUMBER_LENGTH[field.kind]
  const prev = values[HEARD(field.id)] ?? ''
  if (target && prev) {
    const edited = editHeardDigits(prev, message)
    if (edited !== null) return edited.length === target && parseAnswer(field, edited).ok ? [edited] : []
  }
  const frag = digitsFrom(message)
  if (!target || !prev || !frag || prev.length >= target || frag.length >= target) return []
  const missing = target - prev.length
  const found = new Set<string>()
  if (frag.length === missing) {
    // the missing piece usually sits next to an identical group that was heard once
    for (let i = 0; i <= prev.length; i += 1) {
      const before = prev.slice(Math.max(0, i - frag.length), i)
      const after = prev.slice(i, i + frag.length)
      if (before === frag || after === frag) found.add(prev.slice(0, i) + frag + prev.slice(i))
    }
    if (!found.size) {
      const t = simplify(message)
      if (/\b(end|last|ending|after that)\b|ఆఖర|చివర|आखिर|अंत|बाद/u.test(t)) found.add(prev + frag)
      if (/\b(start|first|beginning|before)\b|మొదట|ముందు|शुरू|पहले/u.test(t)) found.add(frag + prev)
    }
  } else if (frag.length > missing) {
    // the person repeated a longer piece ("22 22") that overlaps digits we already have ("22")
    const keep = frag.length - missing
    for (let i = 0; i + keep <= prev.length; i += 1) {
      const segment = prev.slice(i, i + keep)
      for (let j = 0; j + missing <= frag.length; j += 1) {
        if (frag.slice(0, j) + frag.slice(j + missing) === segment) found.add(prev.slice(0, i) + frag + prev.slice(i + keep))
      }
    }
  }
  return [...found].filter((candidate) => candidate.length === target && parseAnswer(field, candidate).ok)
}

const SUPPORT_EMOTIONS: Emotion[] = ['worried', 'nervous', 'sad', 'frustrated', 'angry', 'confused', 'urgent']

/** True when the message expresses a feeling rather than attempting an answer. */
export function isEmotionalAside(emotion: Emotion, message: string): boolean {
  return SUPPORT_EMOTIONS.includes(emotion) && message.trim().split(/\s+/).length >= 3
}

export function setValue(values: Values, field: FormField, value: string): Values {
  const next = { ...values, [field.id]: value }
  delete next[SKIP(field.id)]
  delete next[TRIES(field.id)]
  delete next[HEARD(field.id)]
  delete next[PENDING(field.id)]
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
  /** The message came from speech-to-text (names then get read back for a spelling check). */
  voice?: boolean
}

/** Handles the yes/no answer to "Did you mean 63032 22296?". Returns null if nothing is pending. */
export function resolvePending(input: { template: FormTemplate; lang: Lang; values: Values; field: FormField; message: string; emotion: Emotion; engine: string; seed?: number }): TurnResult | null {
  const { field, lang } = input
  const pending = input.values[PENDING(field.id)]
  if (!pending) return null
  const base = { template: input.template, lang, emotion: input.emotion, engine: input.engine, seed: input.seed }
  if (field.kind === 'name') {
    // "no, it is S R E S T A D E E P" — a correction said in the same breath replaces the guess
    const rest = input.message.trim().replace(/^(?:(?:no|nope|wrong|not correct|incorrect|it'?s|it is|the spelling is|spelling is|correct spelling is|కాదు|नहीं)[,.\s]+)+/iu, '').trim()
    if (rest && rest !== input.message.trim() && parseYesNo(rest) === null) {
      const corrected = parseFor(field, rest, input.values)
      if (corrected.ok) {
        const values = setValue(input.values, field, corrected.value)
        return compose({ ...base, values, intent: 'provide_field', acks: [{ field, value: corrected.value }], updates: [{ field: field.id, value: corrected.value, display: displayValue(field, corrected.value, lang) }] })
      }
    }
  }
  const answer = parseYesNo(input.message)
  if (answer === 'Yes') {
    const values = setValue(input.values, field, pending)
    return compose({ ...base, values, intent: 'provide_field', acks: [{ field, value: pending }], updates: [{ field: field.id, value: pending, display: displayValue(field, pending, lang) }] })
  }
  const values = { ...input.values }
  delete values[PENDING(field.id)]
  if (answer === 'No') {
    delete values[HEARD(field.id)]
    if (field.kind === 'name') return compose({ ...base, values, intent: 'spell_name', lead: say('spellName', lang), forceField: field, skipQuestion: true })
    return compose({ ...base, values, intent: 'invalid', lead: say('sayFullNumber', lang), forceField: field, skipQuestion: true })
  }
  // anything else: treat it as a fresh answer
  const parsed = parseFor(field, input.message, values)
  if (parsed.ok) {
    const next = setValue(values, field, parsed.value)
    return compose({ ...base, values: next, intent: 'provide_field', acks: [{ field, value: parsed.value }], updates: [{ field: field.id, value: parsed.value, display: displayValue(field, parsed.value, lang) }] })
  }
  return failedAnswerTurn({ ...base, values, field, message: input.message })
}

/** Dates, mobile numbers and emails are unambiguous enough to fill from the same sentence. */
function extraDetails(template: FormTemplate, values: Values, answered: FormField, message: string): Array<{ field: FormField; value: string }> {
  const found: Array<{ field: FormField; value: string }> = []
  for (const field of visibleFields(template, values)) {
    if (field.id === answered.id || values[field.id]) continue
    if (field.kind === 'date_past' && answered.kind !== 'date_past') {
      const iso = parseDateValue(message)
      if (iso) {
        const parsed = parseAnswer(field, iso)
        if (parsed.ok) found.push({ field, value: parsed.value })
      }
    } else if (field.kind === 'mobile_in' && answered.kind !== 'mobile_in') {
      const match = /(?:\+?91[\s-]?)?([6-9]\d{4}[\s-]?\d{5})\b/.exec(message)
      if (match) found.push({ field, value: match[1].replace(/\D/g, '') })
    } else if (field.kind === 'email' && /@|at the rate|\bat\b.*\bdot\b/i.test(message)) {
      const email = /[\w.%+-]+@[\w.-]+\.[a-z]{2,}/i.exec(message)
      // spoken: "my email is ravi at gmail dot com"
      const spoken = /(?:e-?mail|mail id|gmail)[^a-z0-9]*(?:id\s*)?(?:is\s*)?(.+)$/i.exec(message)?.[1] ?? message
      const parsed = parseEmail(email ? email[0] : spoken)
      if (parsed.ok) found.push({ field, value: parsed.value })
    }
  }
  return found
}

const LABELLED: Partial<Record<FormField['kind'], RegExp>> = {
  mobile_in: /\b(mobile|phone|cell|contact)\b|మొబైల్|ఫోన్|मोबाइल|फ़ोन|फोन/iu,
  email: /@|\b(e-?mail|gmail|mail id)\b|ఈమెయిల్|ईमेल/iu,
  date_past: /\b(born|birth|dob|date of birth)\b|పుట్టిన|జన్మ|जन्म/iu,
}

/** Clearly labelled details meant for a different question than the one being asked. */
function answersForOtherFields(template: FormTemplate, values: Values, asked: FormField, message: string): Array<{ field: FormField; value: string }> {
  const digitQuestion = ['aadhaar', 'mobile_in', 'pincode', 'number'].includes(asked.kind)
  return extraDetails(template, values, asked, message).filter(({ field }) => {
    const label = LABELLED[field.kind]
    if (!label || !label.test(message)) return false
    // A bare number while we asked for a number is a wrong answer to *this* question, not another one.
    return !(digitQuestion && field.kind !== 'email' && !label.test(message))
  })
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

/** Where "change …" / "go to …" should take the person. Null when it was really an answer. */
export function changeTarget(template: FormTemplate, values: Values, field: FormField | null, target: string | undefined): FormField | null | 'ask' {
  if (target === FIRST_TARGET) return visibleFields(template, values)[0] ?? null
  if (!target || target === THIS_TARGET) {
    // "this" = the question on screen if it already has an answer, otherwise the one just answered
    if (field && values[field.id]) return field
    return previousField(template, values, field) ?? 'ask'
  }
  return findFieldByMention(template, target, values) ?? 'ask'
}

function changeTurn(input: { template: FormTemplate; lang: Lang; values: Values; field: FormField | null; target?: string; message: string; emotion: Emotion; engine: string; seed?: number }): TurnResult | null {
  const { template, lang, values, field, target } = input
  const base = { template, lang, emotion: input.emotion, engine: input.engine, seed: input.seed }
  // "Update" can also be an answer (Aadhaar: new or update?). If the words answer the question, use them.
  const wanted = changeTarget(template, values, field, target)
  const answersQuestion = Boolean(field) && !values[field!.id] && ['choice', 'multi', 'yesno'].includes(field!.kind) && parseFor(field!, input.message, values).ok
  const wantedIsFilled = wanted !== 'ask' && wanted !== null && Boolean(values[wanted.id]) && wanted.id !== field?.id
  if (answersQuestion && target !== FIRST_TARGET && !wantedIsFilled) return null
  if (wanted === 'ask') return compose({ ...base, values, intent: 'change', lead: say('whichToChange', lang), forceField: field, skipQuestion: true })
  if (!wanted) return compose({ ...base, values, intent: 'back', lead: say('nothingToGoBack', lang), forceField: field })
  const label = pick(wanted.labels, lang)
  const current = values[wanted.id]
  const lead = target === FIRST_TARGET
    ? say('backToFirst', lang)
    : current
      ? say('backToValue', lang, { label, value: displayValue(wanted, current, lang) })
      : say('backTo', lang, { label })
  return compose({ ...base, values, intent: 'change', lead, forceField: wanted })
}

/** The person spelled the name out letter by letter: no need to read it back. */
function spelledOut(message: string): boolean {
  return (message.match(/(?:^|\s)[a-z](?=[\s.-]|$)/gi) ?? []).length >= 3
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
  const pendingTurn = field ? resolvePending({ ...base, values, field, message: input.message }) : null
  if (pendingTurn) return pendingTurn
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
    const turn = changeTurn({ ...base, values, field, target, message: input.message })
    if (turn) return turn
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
  // Without the AI we cannot answer every question, but we never save a question as an answer:
  // explain why this detail is needed and ask again. ("98480 12345, okay?" is still an answer.)
  if (field.kind !== 'yesno' && field.kind !== 'consent' && looksLikeQuestion(input.message, parsed.ok)) {
    return compose({ ...base, values, intent: 'explain', explain: field, forceField: field })
  }
  if (parsed.ok && input.voice && field.kind === 'name' && !spelledOut(input.message)) {
    // Speech engines often mangle Indian names ("Srestadeep" → "Dr. Deep"): read it back first.
    values = { ...values, [PENDING(field.id)]: parsed.value }
    return compose({
      ...base,
      values,
      intent: 'confirm_name',
      lead: say('nameCheck', lang, { value: displayValue(field, parsed.value, lang) }),
      forceField: field,
      skipQuestion: true,
    })
  }
  if (parsed.ok) {
    values = setValue(values, field, parsed.value)
    const acks = [{ field, value: parsed.value }]
    const updates = [{ field: field.id, value: parsed.value, display: displayValue(field, parsed.value, lang) }]
    // pick up other clear details said in the same breath ("…and I was born on 5 May 1990")
    for (const extra of extraDetails(template, values, field, input.message)) {
      values = setValue(values, extra.field, extra.value)
      acks.push(extra)
      updates.push({ field: extra.field.id, value: extra.value, display: displayValue(extra.field, extra.value, lang) })
    }
    return compose({ ...base, values, intent: 'provide_field', acks, updates })
  }
  if (repairCandidates(field, input.message, values).length === 1) {
    return failedAnswerTurn({ ...base, values, field, message: input.message, parsed })
  }
  // The right detail at the wrong moment ("my mobile is 98480 12345" while we asked for Aadhaar):
  // keep it in its own field, then ask the current question again.
  const elsewhere = answersForOtherFields(template, values, field, input.message)
  if (elsewhere.length) {
    let next = values
    for (const extra of elsewhere) next = setValue(next, extra.field, extra.value)
    return compose({
      ...base,
      values: next,
      intent: 'provide_field',
      acks: elsewhere,
      updates: elsewhere.map((e) => ({ field: e.field.id, value: e.value, display: displayValue(e.field, e.value, lang) })),
      forceField: field,
    })
  }
  if (isEmotionalAside(emotion, input.message)) {
    // "I'm scared I'll get it wrong" is a feeling, not a wrong answer: reassure and ask again.
    return compose({ ...base, values, intent: 'emotion', explain: emotion === 'confused' ? field : null, forceField: field })
  }
  return failedAnswerTurn({ ...base, values, field, message: input.message, parsed })
}

type ParseFailure = { ok: false; errorType: string; vars?: Record<string, string | number> }

/** What to say when an answer could not be used. Also tries to rebuild a partly heard number. */
export function failedAnswerTurn(input: {
  template: FormTemplate
  lang: Lang
  values: Values
  field: FormField
  message: string
  emotion: Emotion
  engine: string
  seed?: number
  lead?: string
  parsed?: ParseFailure | { ok: true; value: string }
  notes?: string[]
}): TurnResult {
  const { template, lang, field, emotion } = input
  let values = { ...input.values }
  const base = { template, lang, emotion, engine: input.engine, seed: input.seed, notes: input.notes }
  const candidates = repairCandidates(field, input.message, values)
  if (candidates.length === 1) {
    const value = parseAnswer(field, candidates[0])
    if (value.ok) {
      values = { ...values, [PENDING(field.id)]: value.value }
      return compose({
        ...base,
        values,
        intent: 'confirm_number',
        lead: [input.lead, say('didYouMean', lang, { value: displayValue(field, value.value, lang) })].filter(Boolean).join(' '),
        leadSpeech: [input.lead, say('didYouMean', lang, { value: speakableValue(field, value.value, lang) })].filter(Boolean).join(' '),
        forceField: field,
        skipQuestion: true,
      })
    }
  }
  const parsed = (input.parsed && !input.parsed.ok ? input.parsed : parseFor(field, input.message, values)) as ParseFailure | { ok: true; value: string }
  if (parsed.ok) {
    values = setValue(values, field, parsed.value)
    return compose({ ...base, values, intent: 'provide_field', lead: input.lead, acks: [{ field, value: parsed.value }], updates: [{ field: field.id, value: parsed.value, display: displayValue(field, parsed.value, lang) }] })
  }
  values = bumpTries(values, field)
  const vars = parsed.vars
  const heardNow = typeof vars?.digits === 'string' ? vars.digits : ''
  const heardBefore = values[HEARD(field.id)] ?? ''
  if (heardNow && heardNow.length >= heardBefore.length) values[HEARD(field.id)] = heardNow
  const stillShort = Boolean(NUMBER_LENGTH[field.kind]) && Boolean(heardBefore) && candidates.length !== 1
  return compose({
    ...base,
    values,
    intent: 'invalid',
    lead: [input.lead, stillShort ? say('sayFullNumber', lang) : ''].filter(Boolean).join(' ') || undefined,
    error: stillShort ? null : { field, type: parsed.errorType, vars },
    forceField: field,
    issues: [issueFor(field, parsed.errorType, lang, vars)],
  })
}
