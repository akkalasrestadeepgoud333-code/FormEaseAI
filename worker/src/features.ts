import { chatJson } from './ai'
import { deleteRecord, getRecord, listRecords, putRecord } from './db'
import { fail, json, pdfResponse, readJson } from './http'
import { findTemplate } from './templates'
import type { Env, UserRecord } from './types'
import { normalizeLanguage, simplePdf } from './util'

type Language = ReturnType<typeof normalizeLanguage>

type SourceItem = {
  title: string
  url: string
  last_checked: string
  excerpt: string
}

type JourneyPhase = {
  key: string
  title: string
  items: string[]
}

type JourneyPlan = {
  language: Language
  title: string
  detected_application: string
  phases: JourneyPhase[]
  sources: SourceItem[]
  refusal_receipt: string | null
  disclaimer: string
}

type SourceTruth = {
  language: Language
  verified: boolean
  sources: SourceItem[]
  refusal_receipt: string | null
  note: string
}

type DocketDocument = {
  label: string
  text: string
}

type DocketFinding = {
  severity: 'high' | 'medium' | 'low'
  field: string
  label: string
  message: string
  action: string
}

type DocketResult = {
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

type JargonResult = {
  language: Language
  matches: { term: string; meaning: string }[]
  note: string
}

type GrievanceDraft = {
  language: Language
  application: string
  draft: string
  channels: string[]
  disclaimer: string
  submitted: boolean
}

type CounterScript = {
  language: Language
  script: string
  checklist: string[]
  disclaimer: string
}

type FactRecord = {
  key: string
  value: string
  language: Language
  updated_at: string
}

type CaseRecord = {
  id: string
  message: string
  language: Language
  plan: JourneyPlan
  created_at: string
}

type GrievanceRecord = {
  id: string
  language: Language
  application: string
  issue: string
  draft: string
  channel: string
  created_at: string
}

type StatusRecord = {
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

type StoredStatus = {
  id: string
  application: string
  reference: string
  stage: string
  submitted_at: string
  expected_days: number
  language: string
  notes: string
  created_at: string
  updated_at: string
}

type DeadlineRecord = {
  id: string
  title: string
  due_date: string
  source_url: string
  notes: string
  language: Language
  days_left: number
  status: string
}

type StoredDeadline = {
  id: string
  title: string
  due_date: string
  source_url: string
  notes: string
  language: string
  created_at: string
  updated_at: string
}

const FACT_KEYS = new Set(['full_name', 'date_of_birth', 'address', 'mobile', 'aadhaar_number', 'pan', 'father_name', 'business_name'])

const OFFICIAL_FORM_URLS: Record<string, string> = {
  'learner-licence': 'https://parivahan.gov.in/',
  passport: 'https://www.passportindia.gov.in/',
  'aadhaar-update': 'https://uidai.gov.in/',
  'gst-registration': 'https://www.gst.gov.in/',
}

const DISCLAIMERS: Record<Language, string> = {
  English: 'Advisory only. Verify every requirement on the official government source before acting; this is not an official determination and nothing was submitted.',
  Telugu: 'సలహా మాత్రమే. చర్య తీసుకునే ముందు అధికారిక ప్రభుత్వ వనరులో ప్రతి అవసరాన్ని ధృవీకరించండి; ఇది అధికారిక నిర్ణయం కాదు మరియు ఏదీ సమర్పించలేదు.',
  Hindi: 'केवल सलाह है। कार्य करने से पहले आधिकारिक सरकारी स्रोत पर हर आवश्यकता सत्यापित करें; यह आधिकारिक निर्णय नहीं है और कुछ भी जमा नहीं किया गया।',
}

const REFUSALS: Record<Language, string> = {
  English: 'I could not verify this detail in official source extracts. I will not guess.',
  Telugu: 'ఈ వివరాన్ని అధికారిక వనరుల సారాంశాల్లో ధృవీకరించలేకపోయాను. నేను ఊహించను.',
  Hindi: 'मैं आधिकारिक स्रोत अंशों में यह विवरण सत्यापित नहीं कर सका। मैं अनुमान नहीं लगाऊँगा।',
}

const NO_JARGON: Record<Language, string> = {
  English: 'No reviewed jargon terms were detected in this text.',
  Telugu: 'ఈ వచనంలో సమీక్షించిన పదజాలం కనిపించలేదు.',
  Hindi: 'इस पाठ में समीक्षित शब्दावली नहीं मिली।',
}

const NO_MISMATCH: Record<Language, string> = {
  English: 'No obvious name, date, identifier or format mismatch was found in the supplied text.',
  Telugu: 'ఇచ్చిన వచనంలో పేరు, తేదీ, గుర్తింపు సంఖ్య లేదా ఫార్మాట్ అసమతుల్యత కనిపించలేదు.',
  Hindi: 'दिए गए पाठ में नाम, तारीख, पहचान संख्या या प्रारूप का कोई स्पष्ट मतभेद नहीं मिला।',
}

const VERIFY: Record<Language, string> = {
  English: 'Verify the current requirement on the official source before submitting.',
  Telugu: 'సమర్పించే ముందు అధికారిక వనరులో ప్రస్తుత అవసరాన్ని ధృవీకరించండి.',
  Hindi: 'जमा करने से पहले आधिकारिक स्रोत पर वर्तमान आवश्यकता सत्यापित करें।',
}

const JOURNEY_TITLES: Record<Language, string> = {
  English: 'Application journey',
  Telugu: 'దరఖాస్తు ప్రయాణం',
  Hindi: 'आवेदन यात्रा',
}

const PHASE_TITLES: Record<Language, Record<string, string>> = {
  English: { today: 'Today', next: 'Next', after: 'After approval' },
  Telugu: { today: 'ఈ రోజు', next: 'తదుపరి', after: 'ఆమోదం తర్వాత' },
  Hindi: { today: 'आज', next: 'अगला चरण', after: 'स्वीकृति के बाद' },
}

const JOURNEY_ITEMS: Record<Language, Record<string, string[]>> = {
  English: {
    today: ['Write down the exact service you need', 'Find the official portal for your state or department', 'List the documents you already have'],
    next: ['Read the current official instruction for your case', 'Complete the application on the official portal', 'Save the acknowledgement and reference number'],
    after: ['Track progress only through the official portal', 'Respond to official queries with the requested proof', 'Verify the final outcome before acting on it'],
  },
  Telugu: {
    today: ['మీకు కావాల్సిన సేవను రాయండి', 'మీ రాష్ట్రం లేదా శాఖ అధికారిక పోర్టల్ కనుక్కోండి', 'మీ వద్ద ఉన్న పత్రాల జాబితా తయారు చేయండి'],
    next: ['మీ కేసుకు అధికారిక సూచనలు చదవండి', 'అధికారిక పోర్టల్\u200cలో దరఖాస్తు పూర్తి చేయండి', 'గ్రహణ పత్రం మరియు రిఫరెన్స్ నంబర్ భద్రపరచండి'],
    after: ['స్థితిని అధికారిక పోర్టల్\u200cలో మాత్రమే తనిఖీ చేయండి', 'అధికారిక ప్రశ్నలకు అడిగిన పత్రాలతో స్పందించండి', 'చర్య తీసుకునే ముందు చివరి ఫలితాన్ని ధృవీకరించండి'],
  },
  Hindi: {
    today: ['आपको चाहिए वाली सेवा लिखें', 'अपने राज्य या विभाग का आधिकारिक पोर्टल खोजें', 'आपके पास मौजूद दस्तावेज़ों की सूची बनाएँ'],
    next: ['अपने मामले के लिए वर्तमान आधिकारिक निर्देश पढ़ें', 'आधिकारिक पोर्टल पर आवेदन भरें', 'स्वीकृति पत्र और संदर्भ संख्या सहेजें'],
    after: ['स्थिति केवल आधिकारिक पोर्टल पर देखें', 'आधिकारिक प्रश्नों का माँगे गए प्रमाण से उत्तर दें', 'कार्रवाई करने से पहले अंतिम परिणाम सत्यापित करें'],
  },
}

const CHANNELS: Record<Language, string[]> = {
  English: ['Department helpdesk', 'CPGRAMS', 'Common Service Centre', 'Official portal grievance form'],
  Telugu: ['శాఖ హెల్ప్\u200cడెస్క్', 'CPGRAMS', 'కామన్ సర్వీస్ సెంటర్', 'అధికారిక పోర్టల్ ఫిర్యాదు ఫారమ్'],
  Hindi: ['विभाग हेल्पडेस्क', 'CPGRAMS', 'कॉमन सर्विस सेंटर', 'आधिकारिक पोर्टल शिकायत फ़ॉर्म'],
}

const STATUS_LABELS: Record<Language, { onTrack: string; stuck: string }> = {
  English: { onTrack: 'On track', stuck: 'Needs follow-up' },
  Telugu: { onTrack: 'సాధారణం', stuck: 'అనుసరించాలి' },
  Hindi: { onTrack: 'सामान्य', stuck: 'फ़ॉलो-अप चाहिए' },
}

const DEADLINE_LABELS: Record<Language, { upcoming: string; soon: string; overdue: string }> = {
  English: { upcoming: 'Upcoming', soon: 'Due soon', overdue: 'Overdue' },
  Telugu: { upcoming: 'రాబోయే', soon: 'త్వరలో గడువు', overdue: 'గడువు దాటింది' },
  Hindi: { upcoming: 'आगामी', soon: 'शीघ्र नियत तिथि', overdue: 'नियत तिथि बीती' },
}

function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function str(value: unknown, limit = 1000): string {
  return typeof value === 'string' ? value.trim().slice(0, limit) : ''
}

function stringList(value: unknown, maxItems = 10, maxLength = 400): string[] {
  const result: string[] = []
  for (const item of array(value)) {
    if (typeof item !== 'string') continue
    const entry = item.trim().slice(0, maxLength)
    if (!entry || result.includes(entry)) continue
    result.push(entry)
    if (result.length >= maxItems) break
  }
  return result
}

function numberValue(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function positiveDays(value: unknown, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number(str(value, 20))
  return Number.isFinite(parsed) ? Math.max(1, Math.trunc(parsed)) : fallback
}

function findingSeverity(value: unknown): 'high' | 'medium' | 'low' {
  const severity = str(value, 20).toLowerCase()
  if (severity === 'high') return 'high'
  if (severity === 'low') return 'low'
  return 'medium'
}

function isoDate(value: unknown): string {
  const raw = str(value, 40)
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T|$)/.exec(raw)
  if (!match) return ''
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return ''
  return `${match[1]}-${match[2]}-${match[3]}`
}

function nowIso(): string {
  return new Date().toISOString()
}

function todayIso(): string {
  return nowIso().slice(0, 10)
}

function dayDifference(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000)
}

function codeFor(language: Language): string {
  return language === 'Telugu' ? 'te' : language === 'Hindi' ? 'hi' : 'en'
}

function languageOf(value: unknown, user: UserRecord): Language {
  return normalizeLanguage(str(value, 40) || user.preferred_language)
}

function officialUrl(value: unknown): string {
  try {
    const url = new URL(str(value, 500))
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return ''
    const host = url.hostname.toLowerCase()
    return host === 'gov.in' || host.endsWith('.gov.in') || host.endsWith('.nic.in') || host === 'rbi.org.in' || host.endsWith('.rbi.org.in') ? url.toString() : ''
  } catch {
    return ''
  }
}

function sourceItems(value: unknown): SourceItem[] {
  const result: SourceItem[] = []
  for (const item of array(value)) {
    const data = object(item)
    const url = officialUrl(data.url)
    if (!url) continue
    result.push({
      title: str(data.title, 160) || 'Official source',
      url,
      last_checked: isoDate(data.last_checked),
      excerpt: str(data.excerpt, 600),
    })
    if (result.length >= 8) break
  }
  return result
}

function stringMap(value: unknown): Record<string, string> {
  const result: Record<string, string> = {}
  for (const [key, item] of Object.entries(object(value))) {
    if (typeof item === 'string') result[key.slice(0, 80)] = item.slice(0, 1000)
  }
  return result
}

function documentList(value: unknown): DocketDocument[] {
  const result: DocketDocument[] = []
  for (const item of array(value)) {
    const data = object(item)
    const document = { label: str(data.label, 160), text: str(data.text, 6000) }
    if (!document.label && !document.text) continue
    result.push(document)
    if (result.length >= 12) break
  }
  return result
}

async function fingerprint(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(value))
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('').slice(0, 12).toUpperCase()
}

function aiSystem(language: Language, task: string): string {
  return `You are FormEase AI, an independent assistant for Indian public-service forms. Respond in ${language}. ${task} Never claim to be a government authority. Never submit, send, file, upload, pay, or otherwise act on the user's behalf. Do not invent rules, fees, deadlines, case outcomes, legal advice or URLs; use only official government domains (*.gov.in or *.nic.in) and say when official support is missing. Include this official-source disclaimer exactly: ${DISCLAIMERS[language]} Return only one valid JSON object with the requested keys and no markdown.`
}

function journeySystem(language: Language): string {
  return aiSystem(language, `Build a practical application journey from the user's message. JSON keys: language, title, detected_application, phases, sources, refusal_receipt, disclaimer. phases must contain exactly three objects with keys today, next and after; use those exact keys, localized titles, and 2-4 short concrete items each. detected_application must be a short snake_case label such as learner_licence, passport, aadhaar_update, scholarship, bank_account, gst_registration or generic. sources must be an array of {title,url,last_checked,excerpt} with only official government URLs you are confident exist; last_checked must be ISO YYYY-MM-DD or empty and excerpt at most 600 characters. Set refusal_receipt to null when official sources are available, otherwise to: ${REFUSALS[language]} Set disclaimer to the exact disclaimer above. Direct the user to the official portal for every real action.`)
}

function sourceSystem(language: Language): string {
  return aiSystem(language, `Check whether the user's question is supported by official government source extracts you can identify with confidence. JSON keys: language, verified, sources, refusal_receipt, note. Set verified to true only when at least one official source supports the answer. sources must be an array of {title,url,last_checked,excerpt} with official government URLs only; last_checked must be ISO YYYY-MM-DD or empty and excerpt at most 600 characters. When nothing is verified, return sources as an empty array and set refusal_receipt to: ${REFUSALS[language]} otherwise set refusal_receipt to null. Set note to the exact disclaimer above. Never guess a status, rule or deadline.`)
}

function docketSystem(language: Language, fields: { id: string; label: string }[]): string {
  return aiSystem(language, `Compare each supplied form value with the supplied document text. Supplied field ids and labels: ${JSON.stringify(fields)}. JSON keys: findings, actions, checked_fields, risk. findings must be an array of at most 12 objects with keys severity, field, label, message and action; severity must be high, medium or low; field must be one of the supplied field ids; label must match the supplied label; message must be short and specific; action must be practical. checked_fields is the number of supplied fields with a filled value or a matching proof value. risk must be one of low, medium, high or advisory. actions must contain 1-5 short steps. Never modify a document and never submit anything.`)
}

function jargonSystem(language: Language): string {
  return aiSystem(language, `Decode only jargon terms that actually appear in the user's text. JSON keys: matches, note. matches must be an array of at most 10 objects {term,meaning} with plain-language meanings in ${language}; do not invent terms or expand ambiguous abbreviations without support. If no reviewed term is present return an empty array. Set note to the exact disclaimer above.`)
}

function grievanceSystem(language: Language): string {
  return aiSystem(language, `Draft a respectful grievance request using the user's issue and application. JSON keys: draft, channels. Write a short subject line, a factual description, a request for status and guidance, and placeholders for name, reference number and contact. Do not accuse anyone, threaten legal action, invent facts, or claim to represent a government authority. channels must contain 1-5 realistic official helpdesk or grievance options. Nothing will be submitted.`)
}

function counterSystem(language: Language): string {
  return aiSystem(language, `Write a short polite counter-script for a government service desk. JSON keys: script, checklist. The script must be under 120 words, ask which document is missing and where to submit it, and use only documents the user says they have. Do not invent requirements or submit anything. checklist must contain 3-6 short items to carry.`)
}

function normalizeJourney(value: unknown, language: Language): JourneyPlan {
  const data = object(value)
  const rawPhases = array(data.phases).map(object)
  const phases = ['today', 'next', 'after'].map((key, index) => {
    const phase = rawPhases.find((item) => str(item.key, 40) === key) ?? rawPhases[index] ?? {}
    return {
      key,
      title: str(phase.title, 160) || PHASE_TITLES[language][key],
      items: stringList(phase.items, 6, 400).length > 0 ? stringList(phase.items, 6, 400) : JOURNEY_ITEMS[language][key],
    }
  })
  const sources = sourceItems(data.sources)
  return {
    language,
    title: str(data.title, 180) || JOURNEY_TITLES[language],
    detected_application: str(data.detected_application, 80).replace(/\s+/g, '_') || 'generic',
    phases,
    sources,
    refusal_receipt: sources.length > 0 ? null : str(data.refusal_receipt, 500) || REFUSALS[language],
    disclaimer: DISCLAIMERS[language],
  }
}

function normalizeSourceTruth(value: unknown, language: Language): SourceTruth {
  const data = object(value)
  const sources = sourceItems(data.sources)
  return {
    language,
    verified: sources.length > 0 && data.verified !== false,
    sources,
    refusal_receipt: sources.length > 0 ? null : str(data.refusal_receipt, 500) || REFUSALS[language],
    note: DISCLAIMERS[language],
  }
}

function normalizeJargon(value: unknown, language: Language): JargonResult {
  const matches = array(object(value).matches)
    .map(object)
    .map((item) => ({ term: str(item.term, 120), meaning: str(item.meaning, 500) }))
    .filter((item) => item.term && item.meaning)
    .slice(0, 10)
  return {
    language,
    matches,
    note: matches.length > 0 ? DISCLAIMERS[language] : `${NO_JARGON[language]} ${DISCLAIMERS[language]}`,
  }
}

async function buildJourney(env: Env, message: string, language: Language): Promise<JourneyPlan> {
  const data = await chatJson<unknown>(
    env,
    journeySystem(language),
    JSON.stringify({ message, language, official_domain_rule: '*.gov.in or *.nic.in only' }),
  )
  return normalizeJourney(data, language)
}

async function sourceTruth(env: Env, query: string, language: Language): Promise<SourceTruth> {
  const data = await chatJson<unknown>(
    env,
    sourceSystem(language),
    JSON.stringify({ query, language, official_domain_rule: '*.gov.in or *.nic.in only' }),
  )
  return normalizeSourceTruth(data, language)
}

async function checkDocket(
  env: Env,
  formKey: string,
  values: Record<string, string>,
  documents: DocketDocument[],
  language: Language,
): Promise<DocketResult> {
  const template = findTemplate(formKey)
  const code = codeFor(language)
  const sourceUrl = OFFICIAL_FORM_URLS[template.key] ?? template.source_url
  const fields = template.fields.map((field) => ({ id: field.id, label: str((field.labels as Record<string, string>)[code] ?? field.labels.en, 160) }))
  const knownFields = new Set(fields.map((field) => field.id))
  const data = object(
    await chatJson<unknown>(
      env,
      docketSystem(language, fields),
      JSON.stringify({ form_key: template.key, title: (template.title as Record<string, string>)[code] ?? template.title.en, source_url: sourceUrl, values, documents, language }),
    ),
  )
  const findings: DocketFinding[] = array(data.findings)
    .map(object)
    .map((item) => {
      return {
        severity: findingSeverity(item.severity),
        field: str(item.field, 80),
        label: str(item.label, 160),
        message: str(item.message, 600),
        action: str(item.action, 400),
      }
    })
    .filter((item) => knownFields.has(item.field) && item.message)
    .slice(0, 12)
  const checked = fields.filter((field) => str(values[field.id], 1000)).length
  const reported = Math.max(0, Math.trunc(numberValue(data.checked_fields, checked)))
  const actions = stringList(
    [...stringList(data.actions, 5, 400), ...findings.map((finding) => finding.action).filter(Boolean)],
    5,
    400,
  )
  const riskValue = str(data.risk, 20).toLowerCase()
  return {
    language,
    form_key: template.key,
    title: str((template.title as Record<string, string>)[code] ?? template.title.en, 180),
    source_url: sourceUrl,
    draft_id: await fingerprint({ form_key: template.key, values, documents, language }),
    checked_fields: Math.min(fields.length, Math.max(checked, reported)),
    document_count: documents.length,
    findings,
    actions: actions.length > 0 ? actions : [NO_MISMATCH[language], VERIFY[language]],
    risk: riskValue === 'low' || riskValue === 'medium' || riskValue === 'high' || riskValue === 'advisory' ? riskValue : 'advisory',
    disclaimer: DISCLAIMERS[language],
  }
}

async function draftGrievance(env: Env, issue: string, application: string, language: Language): Promise<GrievanceDraft> {
  const data = object(
    await chatJson<unknown>(
      env,
      grievanceSystem(language),
      JSON.stringify({ issue, application, language, submitted: false }),
    ),
  )
  const draft = str(data.draft, 4000) || `Subject: ${application || 'Application'}\n\n${issue}\n\nPlease tell me the current status and the next official step. I can provide any additional document that is required.\n\nName: [your name]\nReference number: [if available]\nContact: [your phone or email]`
  return {
    language,
    application,
    draft,
    channels: stringList(data.channels, CHANNELS[language].length, 160),
    disclaimer: DISCLAIMERS[language],
    submitted: false,
  }
}

async function counterScript(env: Env, need: string, application: string, language: Language): Promise<CounterScript> {
  const data = object(
    await chatJson<unknown>(
      env,
      counterSystem(language),
      JSON.stringify({ need, application, language, submitted: false }),
    ),
  )
  const script = str(data.script, 2000) || `Hello, I need help with ${application || 'my application'}. ${need} Please tell me which document is missing and where I should submit it.`
  return {
    language,
    script,
    checklist: stringList(data.checklist, 6, 300),
    disclaimer: DISCLAIMERS[language],
  }
}

function statusSnapshot(record: StoredStatus): StatusRecord {
  const submittedAt = isoDate(record.submitted_at) || todayIso()
  const expectedDays = positiveDays(record.expected_days, 30)
  const elapsedDays = Math.max(0, dayDifference(submittedAt, todayIso()))
  const stuck = elapsedDays > expectedDays
  const language = normalizeLanguage(str(record.language, 40))
  return {
    id: str(record.id, 120),
    application: str(record.application, 160),
    reference: str(record.reference, 160),
    stage: str(record.stage, 160),
    submitted_at: submittedAt,
    expected_days: expectedDays,
    elapsed_days: elapsedDays,
    language,
    status: stuck ? STATUS_LABELS[language].stuck : STATUS_LABELS[language].onTrack,
    stuck,
    notes: str(record.notes, 1000),
  }
}

function deadlineSnapshot(record: StoredDeadline): DeadlineRecord {
  const dueDate = isoDate(record.due_date) || todayIso()
  const daysLeft = dayDifference(todayIso(), dueDate)
  const language = normalizeLanguage(str(record.language, 40))
  return {
    id: str(record.id, 120),
    title: str(record.title, 200),
    due_date: dueDate,
    source_url: str(record.source_url, 500),
    notes: str(record.notes, 1000),
    language,
    days_left: daysLeft,
    status: daysLeft < 0 ? DEADLINE_LABELS[language].overdue : daysLeft <= 7 ? DEADLINE_LABELS[language].soon : DEADLINE_LABELS[language].upcoming,
  }
}

export async function handleFeaturesApi(request: Request, env: Env, path: string, user: UserRecord): Promise<Response | null> {
  const method = request.method

  if (method === 'POST' && path === 'features/journey') {
    const data = object(await readJson<unknown>(request))
    const message = str(data.message, 1200)
    if (!message) return fail(400, 'Describe the application or life event first')
    return json(await buildJourney(env, message, languageOf(data.language, user)))
  }

  if (method === 'POST' && path === 'features/source-truth') {
    const data = object(await readJson<unknown>(request))
    const message = str(data.message, 1200)
    if (!message) return fail(400, 'Enter a question or official term')
    return json(await sourceTruth(env, message, languageOf(data.language, user)))
  }

  if (method === 'POST' && (path === 'features/docket/check' || path === 'features/docket/pdf')) {
    const data = object(await readJson<unknown>(request))
    const formKey = str(data.form_key, 80)
    const template = findTemplate(formKey)
    if (template.key !== formKey) return fail(422, 'Unknown form type')
    const values = stringMap(data.values)
    const documents = documentList(data.documents)
    const language = languageOf(data.language, user)
    const result = await checkDocket(env, formKey, values, documents, language)
    if (path === 'features/docket/check') return json(result)
    const mode = str(data.mode, 20) === 'counter' ? 'counter' : 'docket'
    const lines = [
      `Draft: ${result.draft_id}`,
      `Form: ${result.title}`,
      `Official source: ${result.source_url}`,
      `Checked fields: ${result.checked_fields}`,
      `Documents: ${result.document_count}`,
      `Risk: ${result.risk}`,
      '',
      ...result.findings.map((finding) => `[${finding.severity}] ${finding.label}: ${finding.message} ${finding.action}`),
      '',
      'Actions:',
      ...result.actions.map((action, index) => `${index + 1}. ${action}`),
    ]
    if (mode === 'counter') {
      lines.push('', 'Counter script:', str(data.counter_script, 2000) || 'No counter script supplied.', 'Checklist:')
      lines.push(...stringList(data.checklist, 10, 300).map((item) => `- ${item}`))
    }
    lines.push('', result.disclaimer, 'Nothing was submitted.')
    return pdfResponse(simplePdf('FormEase docket check', lines), `${template.key}_${mode}.pdf`)
  }

  if (method === 'POST' && path === 'features/jargon/decode') {
    const data = object(await readJson<unknown>(request))
    const text = str(data.text, 4000)
    if (!text) return fail(400, 'Enter text to decode')
    const language = languageOf(data.language, user)
    const result = await chatJson<unknown>(env, jargonSystem(language), JSON.stringify({ text, language }))
    return json(normalizeJargon(result, language))
  }

  if (method === 'POST' && path === 'features/grievance/draft') {
    const data = object(await readJson<unknown>(request))
    const issue = str(data.issue, 1000)
    if (!issue) return fail(400, 'Describe the issue first')
    return json(await draftGrievance(env, issue, str(data.application, 160), languageOf(data.language, user)))
  }

  if (method === 'POST' && path === 'features/counter-script') {
    const data = object(await readJson<unknown>(request))
    const need = str(data.need, 1000)
    if (!need) return fail(400, 'Describe what you need at the counter')
    return json(await counterScript(env, need, str(data.application, 160), languageOf(data.language, user)))
  }

  if (path === 'features/facts') {
    if (method === 'GET') return json({ facts: await listRecords<FactRecord>(env, user.id, 'facts') })
    if (method === 'POST') {
      const data = object(await readJson<unknown>(request))
      const key = str(data.key, 80)
      const value = str(data.value, 2000)
      if (!FACT_KEYS.has(key)) return fail(400, 'Unsupported fact key')
      if (!value) return fail(400, 'Fact value is required')
      if (data.consent !== true) return fail(400, 'Consent is required to save a fact')
      const record: FactRecord = {
        key,
        value,
        language: languageOf(data.language, user),
        updated_at: nowIso(),
      }
      return json(await putRecord(env, user.id, 'facts', record, key))
    }
  }

  if (method === 'DELETE' && path.startsWith('features/facts/')) {
    const key = decodeURIComponent(path.slice('features/facts/'.length))
    await deleteRecord(env, user.id, 'facts', key)
    return json({ ok: true })
  }

  if (path === 'features/cases') {
    if (method === 'GET') return json({ cases: await listRecords<CaseRecord>(env, user.id, 'cases') })
    if (method === 'POST') {
      const data = object(await readJson<unknown>(request))
      const message = str(data.message, 1200)
      if (!message) return fail(400, 'Describe the application or life event first')
      const language = languageOf(data.language, user)
      const plan = await buildJourney(env, message, language)
      const id = crypto.randomUUID()
      const createdAt = nowIso()
      const record: CaseRecord = { id, message, language, plan, created_at: createdAt }
      await putRecord(env, user.id, 'cases', record, id)
      return json({ id, message, language, created_at: createdAt })
    }
  }

  if (path === 'features/statuses') {
    if (method === 'GET') {
      const records = await listRecords<StoredStatus>(env, user.id, 'statuses')
      return json({ statuses: records.map(statusSnapshot) })
    }
    if (method === 'POST') {
      const data = object(await readJson<unknown>(request))
      const submittedAt = isoDate(data.submitted_at)
      const application = str(data.application, 160)
      if (!application) return fail(400, 'Application is required')
      if (!submittedAt) return fail(400, 'Submitted date must be YYYY-MM-DD')
      const id = crypto.randomUUID()
      const timestamp = nowIso()
      const record: StoredStatus = {
        id,
        application,
        reference: str(data.reference, 160),
        stage: str(data.stage, 160) || 'Submitted',
        submitted_at: submittedAt,
        expected_days: positiveDays(data.expected_days, 30),
        language: languageOf(data.language, user),
        notes: str(data.notes, 1000),
        created_at: timestamp,
        updated_at: timestamp,
      }
      await putRecord(env, user.id, 'statuses', record, id)
      return json(statusSnapshot(record))
    }
  }

  if (method === 'PATCH' && path.startsWith('features/statuses/')) {
    const id = decodeURIComponent(path.slice('features/statuses/'.length))
    const existing = await getRecord<StoredStatus>(env, user.id, 'statuses', id)
    if (!existing) return fail(404, 'Status record not found')
    const data = object(await readJson<unknown>(request))
    const updates: Partial<StoredStatus> = {}
    if ('stage' in data) updates.stage = str(data.stage, 160)
    if ('notes' in data) updates.notes = str(data.notes, 1000)
    if ('expected_days' in data) updates.expected_days = positiveDays(data.expected_days, existing.expected_days)
    if (Object.keys(updates).length === 0) return fail(400, 'No status changes were provided')
    return json(statusSnapshot(await putRecord(env, user.id, 'statuses', { ...existing, ...updates }, id)))
  }

  if (path === 'features/deadlines') {
    if (method === 'GET') {
      const records = await listRecords<StoredDeadline>(env, user.id, 'deadlines')
      records.sort((left, right) => isoDate(left.due_date).localeCompare(isoDate(right.due_date)))
      return json({ deadlines: records.map(deadlineSnapshot) })
    }
    if (method === 'POST') {
      const data = object(await readJson<unknown>(request))
      const dueDate = isoDate(data.due_date)
      const title = str(data.title, 200)
      if (!title) return fail(400, 'Deadline title is required')
      if (!dueDate) return fail(400, 'Due date must be YYYY-MM-DD')
      const id = crypto.randomUUID()
      const timestamp = nowIso()
      const record: StoredDeadline = {
        id,
        title,
        due_date: dueDate,
        source_url: str(data.source_url, 500),
        notes: str(data.notes, 1000),
        language: languageOf(data.language, user),
        created_at: timestamp,
        updated_at: timestamp,
      }
      await putRecord(env, user.id, 'deadlines', record, id)
      return json(deadlineSnapshot(record))
    }
  }

  if (method === 'DELETE' && path.startsWith('features/deadlines/')) {
    const id = decodeURIComponent(path.slice('features/deadlines/'.length))
    await deleteRecord(env, user.id, 'deadlines', id)
    return json({ ok: true })
  }

  if (path === 'features/grievances') {
    if (method === 'GET') return json({ grievances: await listRecords<GrievanceRecord>(env, user.id, 'grievances') })
    if (method === 'POST') {
      const data = object(await readJson<unknown>(request))
      const issue = str(data.issue, 1000)
      if (!issue) return fail(400, 'Describe the issue first')
      const application = str(data.application, 160)
      const language = languageOf(data.language, user)
      const draft = await draftGrievance(env, issue, application, language)
      const id = crypto.randomUUID()
      const createdAt = nowIso()
      const record: GrievanceRecord = {
        id,
        language,
        application,
        issue,
        draft: draft.draft,
        channel: str(data.channel, 160),
        created_at: createdAt,
      }
      await putRecord(env, user.id, 'grievances', record, id)
      return json({ id, created_at: createdAt })
    }
  }

  if (method === 'GET' && path === 'features/export') {
    const statuses = await listRecords<StoredStatus>(env, user.id, 'statuses')
    const deadlines = await listRecords<StoredDeadline>(env, user.id, 'deadlines')
    deadlines.sort((left, right) => isoDate(left.due_date).localeCompare(isoDate(right.due_date)))
    return json({
      facts: await listRecords<FactRecord>(env, user.id, 'facts'),
      cases: await listRecords<CaseRecord>(env, user.id, 'cases'),
      statuses: statuses.map(statusSnapshot),
      deadlines: deadlines.map(deadlineSnapshot),
      grievances: await listRecords<GrievanceRecord>(env, user.id, 'grievances'),
    })
  }

  return null
}
