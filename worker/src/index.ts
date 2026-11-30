import type { Env, UserRecord } from './types'
import { liveConfig, liveToken } from './live'
import { fail, handleErrors, json, readJson, sessionCookie } from './http'
import { createSession, currentUser, guestUser, hashPassword, publicUser, sessionHeader, verifyPassword } from './auth'
import { chat, chatJsonMessages, providerStatus, transcribeAudio, type ChatMessage } from './ai'
import { detectFormRequest, normalizeFormNames } from './templates'
import { listRecords } from './db'
import { base64ToBytes, normalizeLanguage } from './util'
import { handleFormsApi } from './forms'
import { handleFeaturesApi } from './features'
import { handleRecoveryApi } from './recovery'

type WorkerEnv = Env & { ALLOWED_ORIGIN?: string }
type Language = 'English' | 'Telugu' | 'Hindi'
type Payload = Record<string, unknown>
type ApiHandler = (
  request: Request,
  env: Env,
  path: string,
  user: UserRecord,
) => Promise<Response | null | undefined> | Response | null | undefined
type AssistantSource = { title: string; url: string; last_checked: string; excerpt: string }
type OfficialDocument = AssistantSource & { id: string; application_ids: string[]; keywords: string[] }
type AssistantSection = { title: string; items: string[] }
type AssistantReply = {
  intro: string
  sections: AssistantSection[]
  note: string
  suggested: string[]
  engine: string
  sourceCount: number
  sources: AssistantSource[]
  refusal_receipt: string | null
  language: Language
  model: string
  emotion?: string
  tone?: string
  pace?: number
}
type AssistantDraft = {
  intro?: unknown
  sections?: unknown
  note?: unknown
  suggested?: unknown
  emotion?: unknown
  tone?: unknown
  pace?: unknown
}

const LANGUAGES: readonly Language[] = ['English', 'Telugu', 'Hindi']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_RE = /^\+?\d{7,15}$/
const MAX_AUDIO_BYTES = 10 * 1024 * 1024
const STOPWORDS = new Set([
  'what', 'which', 'where', 'when', 'how', 'why', 'who', 'do', 'does', 'did', 'is', 'are', 'was', 'were',
  'can', 'could', 'should', 'would', 'will', 'want', 'need', 'have', 'has', 'get', 'apply', 'application',
  'documents', 'document', 'required', 'help', 'please', 'tell', 'about', 'with', 'from', 'into', 'this',
  'that', 'these', 'those', 'the', 'and', 'for', 'you', 'your', 'up', 'sup',
  'of', 'my', 'me', 'i', 'a', 'an', 'to', 'in', 'on', 'at', 'by', 'it', 'its', 'as', 'be', 'been', 'being',
  'current', 'currently', 'know', 'just', 'name', 'fruits', 'fruit', 'common', 'list', 'give', 'some', 'example', 'examples',
])

const DOMAIN_TOKENS = new Set([
  'passport', 'aadhaar', 'uidai', 'sarathi', 'rto', 'licence', 'license', 'learner', 'driving',
  'scholarship', 'nsp', 'bank', 'kyc', 'gst', 'pan', 'voter', 'form', 'fee', 'fees', 'charges',
  'पासपोर्ट', 'आधार', 'छात्रवृत्ति', 'बैंक', 'जीएसटी', 'ड्राइविंग', 'లర్నర్', 'పాస్', 'స్కాలర్', 'ఆధార్',
])


const OFFICIAL_SOURCES: OfficialDocument[] = [
  {
    id: 'driving-apply',
    application_ids: ['learning-driving-licence'],
    keywords: ['driving licence', 'learner licence', 'sarathi', 'rto', 'డ్రైవింగ్ లైసెన్స్', 'లర్నర్ లైసెన్స్', 'ड्राइविंग लाइसेंस', 'लर्नर लाइसेंस'],
    title: 'Parivahan - How to apply for learner\'s licence',
    url: 'https://parivahan.gov.in/en/faq/learners-license-related-services?page=4',
    last_checked: '2026-11-28',
    excerpt: 'To apply for a new learner\'s licence, visit https://sarathi.parivahan.gov.in/, select the concerned state, choose Application for New Learners License from the Learner\'s License menu, fill the Learner\'s Licence application Form 5, click Next, and visit the RTO on the scheduled date with original documents and the fee slip. The flow may differ from state to state.',
  },
  {
    id: 'driving-documents',
    application_ids: ['learning-driving-licence'],
    keywords: ['driving licence documents', 'learner licence documents', 'form 1', 'form 1a', 'డ్రైవింగ్ లైసెన్స్ పత్రాలు', 'ड्राइविंग लाइसेंस दस्तावेज़'],
    title: 'Parivahan - Documents required at RTO',
    url: 'https://parivahan.gov.in/en/faq/learners-license-related-services',
    last_checked: '2026-11-28',
    excerpt: 'Documents to carry to the RTO: print the acknowledgement from application status, which shows the required documents; print Form 1 and Form 1A where applicable; carry the appointment letter and fee receipt. Form 1 is a self-declaration medical form. Form 1A is required for applicants aged 40 years or above.',
  },
  {
    id: 'driving-validity',
    application_ids: ['learning-driving-licence'],
    keywords: ['learner licence validity', 'driving licence after learner', 'లర్నర్ లైసెన్స్ వాలిడిటీ', 'लर्नर लाइसेंस वैधता'],
    title: 'Parivahan - Learner licence validity',
    url: 'https://parivahan.gov.in/en/content/faq',
    last_checked: '2026-11-28',
    excerpt: 'A learner\'s licence is valid for 6 months and is valid throughout India. A new driving licence application can be made after 30 days. An expired learner\'s licence cannot be renewed; the applicant must apply for a new learner\'s licence.',
  },
  {
    id: 'passport-basics',
    application_ids: ['passport'],
    keywords: ['passport', 'passport documents', 'fresh passport', 'పాస్\u200cపోర్ట్', 'पासपोर्ट'],
    title: 'Passport Seva - Getting started',
    url: 'https://www.passportindia.gov.in/psp/GettingStarted',
    last_checked: '2026-11-28',
    excerpt: 'Basic supporting documents for a passport application include proof of date of birth, identity proof with photograph, proof of residence, and proof of nationality. Applicants should confirm the jurisdictional Passport Office, Passport Seva Kendra or Post Office Passport Seva Kendra before submission.',
  },
  {
    id: 'passport-process',
    application_ids: ['passport'],
    keywords: ['passport apply online', 'passport appointment', 'passport seva kendra', 'పాస్\u200cపోర్ట్ దరఖాస్తు', 'पासपोर्ट आवेदन'],
    title: 'Passport Seva - Application and appointment process',
    url: 'https://www.passportindia.gov.in/psp/GettingStarted',
    last_checked: '2026-11-28',
    excerpt: 'The passport process is online registration, filling and submitting the online application form, scheduling an appointment, and visiting a Passport Seva Kendra or Post Office Passport Seva Kendra. Online fee payment is mandatory for booking an appointment. Visit the PSK or POPSK with requisite original documents and photocopies; a photograph is not required.',
  },
  {
    id: 'passport-address-proof',
    application_ids: ['passport'],
    keywords: ['passport address proof', 'passport aadhaar', 'passport rent agreement', 'पासपोर्ट पता प्रमाण'],
    title: 'Passport Seva - Proof of address list',
    url: 'https://www.passportindia.gov.in/psp/ListDocuments',
    last_checked: '2026-11-28',
    excerpt: 'Acceptable proof of address documents include water bill, telephone bill, electricity bill, income tax assessment order, Election Commission photo ID card, gas connection proof, employer certificate, spouse\'s or parent\'s passport copy where applicable, Aadhaar card, rent agreement, and photo passbook of a running bank account. Present address proof is required.',
  },
  {
    id: 'passport-fresh',
    application_ids: ['passport'],
    keywords: ['fresh passport documents', 'passport minor documents', 'passport ECR', 'పాస్\u200cపోర్ట్ ఫ్రెష్'],
    title: 'Passport Seva - Document Required for Fresh Passport',
    url: 'https://www.passportindia.gov.in/psp/docAdvisor/attachmentAdvFreshInp',
    last_checked: '2026-11-28',
    excerpt: 'Applicants must furnish original documents along with one set of self-attested photocopies at the Passport Seva Kendra. For minor applicants, present address proof in the name of a parent can be submitted. A minor applicant is eligible for Non-ECR until attaining the age of 18 years.',
  },
  {
    id: 'aadhaar-enrolment',
    application_ids: ['aadhaar-card'],
    keywords: ['aadhaar enrolment', 'aadhaar card apply', 'uidai', 'ఆధార్', 'आधार कार्ड'],
    title: 'UIDAI - Aadhaar enrolment',
    url: 'https://uidai.gov.in/en/aadhaar-enrolment',
    last_checked: '2026-11-28',
    excerpt: 'Aadhaar enrolment includes visiting an Enrolment Centre, filling the enrolment form, getting demographic and biometric data captured, submitting proof of identity and address documents, and collecting the acknowledgement slip containing the Enrolment ID.',
  },
  {
    id: 'aadhaar-documents',
    application_ids: ['aadhaar-card'],
    keywords: ['aadhaar documents', 'aadhaar proof of identity', 'aadhaar proof of address', 'UIDAI documents', 'ఆధార్ పత్రాలు', 'आधार दस्तावेज़'],
    title: 'UIDAI - Enrolment documents',
    url: 'https://uidai.gov.in/en/enrolment-documents',
    last_checked: '2026-11-28',
    excerpt: 'UIDAI provides enrolment and update forms and supporting document lists for residents, NRIs, children and foreign nationals. The acceptable document list includes valid Indian passport, ration card, voter ID, driving licence, government photo identity card, birth certificate, electricity bill, water bill, telephone bill, bank passbook and bank statement.',
  },
  {
    id: 'aadhaar-update',
    application_ids: ['aadhaar-card'],
    keywords: ['aadhaar update', 'aadhaar address update', 'aadhaar name change', 'ఆధార్ అప్\u200cడేట్', 'आधार अपडेट'],
    title: 'UIDAI - Updating data on Aadhaar',
    url: 'https://uidai.gov.in/en/updating-data-on-aadhaar',
    last_checked: '2026-11-28',
    excerpt: 'UIDAI accepts a wide range of proof of identity and proof of address documents for Aadhaar updates. Biometric information includes iris, fingerprints and facial photograph. Supporting documents must be valid and verifiable.',
  },
  {
    id: 'scholarship-process',
    application_ids: ['scholarship'],
    keywords: ['scholarship', 'national scholarship portal', 'NSP', 'scholarship apply', 'స్కాలర్\u200cషిప్', 'छात्रवृत्ति'],
    title: 'National Scholarship Portal - FAQ',
    url: 'https://nsp.gov.in/fagPage',
    last_checked: '2026-11-28',
    excerpt: 'Students fulfilling the scheme guidelines of the respective ministries are eligible to apply. Closure dates for scholarship applications are published on the National Scholarship Portal. For a fresh application, the student logs in, fills the application, saves it to get a Temporary ID, completes registration, and receives a Permanent Registration ID. Fields marked with a red asterisk are mandatory.',
  },
  {
    id: 'scholarship-otr-documents',
    application_ids: ['scholarship'],
    keywords: ['scholarship OTR', 'scholarship documents', 'NSP documents', 'Aadhaar scholarship', 'छात्रवृत्ति दस्तावेज़'],
    title: 'National Scholarship Portal - OTR and scholarship FAQ PDF',
    url: 'https://uat.nsp.gov.in/public/schemeGuidelines/DEPDFAQ.pdf',
    last_checked: '2026-11-28',
    excerpt: 'One Time Registration is a 14-digit number based on Aadhaar or Aadhaar Enrolment ID and is required to apply for scholarships from AY 2024-25. For scholarships above Rs 50,000, portal uploads include student photograph, parental income certificate, Aadhaar card or enrolment number, previous year mark sheet, tuition fee receipt, and bank passbook or cancelled cheque leaf.',
  },
  {
    id: 'bank-kyc',
    application_ids: ['bank-account'],
    keywords: ['bank account', 'bank account KYC', 'KYC documents', 'savings account', 'బ్యాంకు ఖాతా', 'बैंक खाता', 'केवाईसी'],
    title: 'RBI - FAQs on Master Direction on KYC',
    url: 'https://www.rbi.org.in/commonman/Upload/English/FAQs/PDFs/KYC09062025.pdf',
    last_checked: '2026-11-28',
    excerpt: 'KYC is mandatory when commencing an account-based relationship. For an individual account, banks require one Officially Valid Document containing name and address, such as passport, driving licence, proof of possession of Aadhaar number, Voter\'s Identity Card, NREGA job card or National Population Register letter; PAN or Form 60; and other documents as required by the bank for nature of business and financial status.',
  },
  {
    id: 'bank-small-account',
    application_ids: ['bank-account'],
    keywords: ['small account', 'bank account without documents', 'Aadhaar mandatory bank account', 'बैंक खाता बिना दस्तावेज़'],
    title: 'RBI - FAQs on Master Direction on KYC',
    url: 'https://www.rbi.org.in/commonman/Upload/English/FAQs/PDFs/KYC09062025.pdf',
    last_checked: '2026-11-28',
    excerpt: 'A customer without an Officially Valid Document can open a Small Account with a self-attested photograph and designation officer certification. The Small Account is initially operational for 12 months. Aadhaar is not mandatory for KYC, except for receiving benefits or subsidies under notified schemes.',
  },
  {
    id: 'gst-apply',
    application_ids: ['gst-registration'],
    keywords: ['GST registration', 'GST apply', 'GST portal', 'gst.gov.in', 'జీఎస్టీ రిజిస్ట్రేషన్', 'जीएसटी पंजीकरण'],
    title: 'GST Portal - Apply for Registration Normal Taxpayer',
    url: 'https://tutorial.gst.gov.in/userguide/registration/Apply_for_Registration_Normal_Taxpayer.htm',
    last_checked: '2026-11-28',
    excerpt: 'To apply for GST registration, access https://www.gst.gov.in/ and click Services > Registration > New Registration or the Register Now link. PAN of the business or proprietor is mandatory. The application includes tabs for business details, promoters and partners, authorised signatory, principal place of business, additional places of business, goods and services, state-specific information, Aadhaar authentication and verification.',
  },
  {
    id: 'gst-documents',
    application_ids: ['gst-registration'],
    keywords: ['GST documents', 'GST registration documents', 'GST proof of business', 'जीएसटी दस्तावेज़'],
    title: 'GST Portal - Registration document checklist',
    url: 'https://tutorial.gst.gov.in/cbt/registration/gstregistration/course/story_content/external_files/GST_Registration_Document_Checklist.pdf',
    last_checked: '2026-11-28',
    excerpt: 'GST registration documents include proof of constitution of business such as partnership deed, trust deed or certificate of incorporation; photograph and proof of appointment of authorised signatory; and proof of principal place of business such as property tax receipt, municipal khata copy, electricity bill, rent or lease agreement, or consent letter.',
  },
  {
    id: 'learner-licence-fees',
    application_ids: ['learning-driving-licence'],
    keywords: ['application fee', 'learner licence fee', 'driving licence fees', 'fee', 'లర్నర్ లైసెన్స్ ఫీజు', 'लर्नर लाइसेंस शुल्क'],
    title: 'Parivahan - Licensing Related Fees and Charges',
    url: 'https://parivahan.gov.in/en/content/licensing-related-fees-charges',
    last_checked: '2026-11-28',
    excerpt: 'Official Parivahan licensing fees: issue of learner\'s licence in Form 3 is Rs 150 for each class of vehicle; learner\'s licence test or repeat test fee is Rs 50; competence-to-drive test or repeat test is Rs 300 for each class of vehicle; issue of driving licence is Rs 200; renewal of driving licence is Rs 200; addition of another class of vehicle is Rs 500. Sarathi shows the exact fee slip after the applicant selects the concerned state and service.',
  },
  {
    id: 'passport-fees',
    application_ids: ['passport'],
    keywords: ['passport fee', 'application fee', 'passport charges', 'fee', 'పాస్\u200cపోర్ట్ ఫీజు', 'पासपोर्ट शुल्क'],
    title: 'Passport Seva - Fee Structure',
    url: 'https://www.passportindia.gov.in/psp/onlineHtml/feeDocument',
    last_checked: '2026-11-28',
    excerpt: 'Official Passport Seva fee structure: fresh passport or reissue with 36 pages is Rs 2,500 and with 60 pages is Rs 3,500. Fresh passport or reissue for minors below 18 with 36 pages is Rs 1,750. Tatkaal fee is an additional Rs 2,500. Police Clearance Certificate is Rs 750. Fees are non-refundable. A 10 percent rebate on the basic passport fee applies to fresh applications for minors up to 8 years and senior citizens above 60 years. Fees were revised with effect from 1 July 2026.',
  },
]

const ASSISTANT_SYSTEM = `You are FormEase AI, a warm, concise conversational assistant for English, Telugu and Hindi. Understand the user's exact intent and answer only what was asked. Do not volunteer forms, licences, documents, official pages, checklists or next steps unless the user asked for that topic.

Reply in the requested response language. Understand English, Telugu and Hindi input even when mixed. Keep personal names, account numbers and document numbers exactly as supplied.

Length rules: greetings and thanks get one short sentence. Capability or identity questions get one direct sentence. Simple questions get one or two sentences. Detailed requests get at most 80 words. Use sections only when the user asks for steps or detailed information. Use note and suggested only when official sources are supplied and relevant.

Official sources are only for government form and document questions. When official_sources is empty, answer general knowledge questions normally in one or two sentences; do not say the answer is missing from the provided information. If a factual detail about a form is not confirmed by supplied sources, say you are not sure instead of inventing it. Never add forms, licences, documents, official pages or checklists to unrelated questions. Never claim to submit an application, make a payment, give legal advice, or speak for a government authority.

When the user is actually filling a form, guide one step at a time. Ask for only one missing field at a time, explain why it is needed, repeat values for confirmation, flag likely mistakes gently, and never mark anything as submitted.

Detect emotion from the user's words and history. Choose emotion from: neutral, happy, hopeful, calm, curious, confused, worried, nervous, frustrated, sad, urgent, angry. Choose tone from: warm, calm, encouraging, respectful, gentle, direct, professional, excited. Choose pace from 0.85 to 1.15, slower for worry, sadness or frustration and normal otherwise. For urgent users, give the shortest safe answer. For frustrated users, acknowledge briefly and stay concise.

Few-shot style examples, never copied verbatim:
- User: "hi" -> intro "Hello! How can I help?" sections [], note "", suggested [].
- User: "do you know English?" -> intro "Yes, I can help in English, Telugu and Hindi." sections [], note "", suggested [].
- User: "Who is the Prime Minister of India?" -> one direct sentence, sections [], note "", suggested [].
- User: "I am worried I will miss the deadline." Requested language Telugu. Gentle Telugu, emotion worried, tone gentle, pace 0.85, one calm next step.
- User: "నాకు ఈ ఫారమ్ అర్థం కావడం లేదు." Simple Telugu, emotion confused, tone encouraging, pace 0.9, explain only the current field.
- User: "मुझे पासपोर्ट चाहिए पर समय कम है." Concise Hindi, emotion urgent, tone direct, pace 1.1, shortest safe next step.

Return only valid JSON with keys: intro (string), sections (array of objects with title:string and items:string[]), note (string), suggested (array of strings), emotion (string), tone (string), pace (number).`

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function validLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value)
}

function normalizeEmail(value: unknown): string {
  return text(value).toLowerCase()
}

function normalizePhone(value: unknown): string {
  return text(value).replace(/[\s-]/g, '')
}

function nowIso(): string {
  return new Date().toISOString()
}

function isUniqueError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return /unique|constraint/i.test(message)
}

function userFromRow(row: Record<string, unknown>): UserRecord {
  return {
    id: String(row.id ?? ''),
    full_name: String(row.full_name ?? ''),
    email: String(row.email ?? ''),
    phone: String(row.phone ?? ''),
    preferred_language: validLanguage(row.preferred_language) ? row.preferred_language : 'English',
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
  }
}

function allowedCorsOrigin(origin: string | null, env: Env): string | null {
  if (!origin) return null
  const configured = (env as WorkerEnv).ALLOWED_ORIGIN
  if (configured && configured === origin) return origin
  if (/^https:\/\/[a-z0-9-]+\.github\.io$/i.test(origin)) return origin
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return origin
  if (origin === 'capacitor://localhost') return origin
  return null
}

function withCors(response: Response, request: Request, env: Env): Response {
  const allowed = allowedCorsOrigin(request.headers.get('Origin'), env)
  if (!allowed) return response
  const headers = new Headers(response.headers)
  const vary = headers.get('Vary')
  headers.set('Vary', vary ? (vary.toLowerCase().split(/\s*,\s*/).includes('origin') ? vary : `${vary}, Origin`) : 'Origin')
  headers.set('Access-Control-Allow-Origin', allowed)
  headers.set('Access-Control-Allow-Credentials', 'true')
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS')
  headers.set('Access-Control-Allow-Headers', 'Content-Type')
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}

async function register(request: Request, env: Env): Promise<Response> {
  const body = await readJson<Payload>(request)
  const full_name = text(body.full_name)
  const email = normalizeEmail(body.email)
  const password = typeof body.password === 'string' ? body.password : ''
  const phone = normalizePhone(body.phone)
  const preferred_language = body.preferred_language === undefined ? 'English' : body.preferred_language

  if (full_name.length < 2 || full_name.length > 80) return fail(400, 'Full name must be between 2 and 80 characters')
  if (email.length > 254 || !EMAIL_RE.test(email)) return fail(400, 'Enter a valid email address')
  if (password.length < 8 || password.length > 128) return fail(400, 'Password must be between 8 and 128 characters')
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return fail(400, 'Password must include at least one letter and one number')
  if (phone && !PHONE_RE.test(phone)) return fail(400, 'Enter a valid phone number or leave it blank')
  if (!validLanguage(preferred_language)) return fail(400, 'Preferred language must be English, Telugu or Hindi')

  const { salt, hash } = await hashPassword(password)
  const timestamp = nowIso()
  const user: UserRecord = {
    id: crypto.randomUUID(),
    full_name,
    email,
    phone,
    preferred_language,
    created_at: timestamp,
    updated_at: timestamp,
  }

  try {
    await env.DB.prepare(
      'INSERT INTO users (id, email, full_name, phone, preferred_language, password_salt, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
      .bind(user.id, user.email, user.full_name, user.phone, user.preferred_language, salt, hash, timestamp, timestamp)
      .run()
  } catch (error) {
    if (isUniqueError(error)) return fail(409, 'An account with this email already exists')
    throw error
  }

  const token = await createSession(env, user.id)
  return json(publicUser(user), 200, { 'Set-Cookie': sessionHeader(token, request) })
}

async function login(request: Request, env: Env): Promise<Response> {
  const body = await readJson<Payload>(request)
  const email = normalizeEmail(body.email)
  const password = typeof body.password === 'string' ? body.password : ''
  if (email.length > 254 || !EMAIL_RE.test(email)) return fail(400, 'Enter a valid email address')
  if (!password) return fail(400, 'Password is required')

  const row = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first()
  if (!row) return fail(401, 'Invalid email or password')
  const record = row as Record<string, unknown>
  const matches = await verifyPassword(password, String(record.password_salt ?? ''), String(record.password_hash ?? ''))
  if (!matches) return fail(401, 'Invalid email or password')

  const token = await createSession(env, String(record.id))
  return json(publicUser(userFromRow(record)), 200, { 'Set-Cookie': sessionHeader(token, request) })
}

async function logout(request: Request, env: Env): Promise<Response> {
  const user = await currentUser(env, request)
  if (user) await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id).run()
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0, new URL(request.url).protocol === 'https:') })
}

async function me(request: Request, env: Env): Promise<Response> {
  const user = await currentUser(env, request)
  if (!user) return fail(401, 'Not authenticated')
  return json(publicUser(user))
}

async function updateProfile(request: Request, env: Env): Promise<Response> {
  const user = await currentUser(env, request)
  if (!user) return fail(401, 'Not authenticated')
  const body = await readJson<Payload>(request)
  const updates: Record<string, string> = {}

  if ('full_name' in body) {
    const value = text(body.full_name)
    if (value.length < 2 || value.length > 80) return fail(400, 'Full name must be between 2 and 80 characters')
    updates.full_name = value
  }
  if ('email' in body) {
    const value = normalizeEmail(body.email)
    if (value.length > 254 || !EMAIL_RE.test(value)) return fail(400, 'Enter a valid email address')
    updates.email = value
  }
  if ('phone' in body) {
    const value = normalizePhone(body.phone)
    if (value && !PHONE_RE.test(value)) return fail(400, 'Enter a valid phone number or leave it blank')
    updates.phone = value
  }
  if ('preferred_language' in body) {
    if (!validLanguage(body.preferred_language)) return fail(400, 'Preferred language must be English, Telugu or Hindi')
    updates.preferred_language = body.preferred_language
  }
  if (Object.keys(updates).length === 0) return fail(400, 'No profile changes were provided')

  const keys = Object.keys(updates)
  try {
    await env.DB.prepare(`UPDATE users SET ${keys.map((key) => `${key} = ?`).join(', ')}, updated_at = ? WHERE id = ?`)
      .bind(...keys.map((key) => updates[key]), nowIso(), user.id)
      .run()
  } catch (error) {
    if (isUniqueError(error)) return fail(409, 'An account with this email already exists')
    throw error
  }

  const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first()
  if (!row) return fail(401, 'Not authenticated')
  return json(publicUser(userFromRow(row as Record<string, unknown>)))
}

async function transcribe(request: Request, env: Env): Promise<Response> {
  const user = (await currentUser(env, request)) ?? guestUser()
  if (Number(request.headers.get('Content-Length') ?? 0) > MAX_AUDIO_BYTES) return fail(413, 'Audio file is too large')

  let audio: Uint8Array
  let language = user.preferred_language || 'English'
  const contentType = request.headers.get('Content-Type') ?? ''
  if (contentType.includes('multipart/form-data')) {
    const form = await request.formData()
    const fileValue = form.get('file') ?? form.get('audio')
    if (!(fileValue instanceof File)) return fail(400, 'Audio file is required')
    language = text(form.get('language')) || language
    if (fileValue.size > MAX_AUDIO_BYTES) return fail(413, 'Audio file is too large')
    audio = new Uint8Array(await fileValue.arrayBuffer())
  } else {
    const body = await readJson<{ audio?: unknown; language?: unknown }>(request)
    if (typeof body.audio !== 'string' || !body.audio.trim()) return fail(400, 'Audio data is required')
    language = text(body.language) || language
    try {
      audio = base64ToBytes(body.audio)
    } catch {
      return fail(400, 'Invalid audio data')
    }
  }

  if (!audio.byteLength) return fail(400, 'Empty audio file')
  if (audio.byteLength > MAX_AUDIO_BYTES) return fail(413, 'Audio file is too large')
  const transcript = await transcribeAudio(env, audio, language)
  return json({ text: transcript, language, engine: 'workers-ai', model: 'whisper-large-v3-turbo' })
}

function tokens(value: string): string[] {
  return (value.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((token) => token.length > 1)
}

function inferApplication(message: string): string | undefined {
  const value = normalizeFormNames(message)
  if (/aadhaar|uidai|ఆధార|आधार/.test(value)) return 'aadhaar-card'
  if (/passport|పాస్\u200cపోర్ట్|పాస్పోర్ట్|पासपोर्ट/.test(value)) return 'passport'
  if (/learner|driving|licen[cs]e|sarathi|rto|లర్నర్|డ్రైవింగ్|ड्राइविंग/.test(value)) return 'learning-driving-licence'
  if (/scholarship|nsp|స్కాలర్|छात्रवृत्ति/.test(value)) return 'scholarship'
  if (/bank|kyc|బ్యాంక్|बैंक/.test(value)) return 'bank-account'
  if (/gst|జీఎస్టీ|जीएसटी/.test(value)) return 'gst-registration'
  return undefined
}

function retrieveSources(message: string, preferredApplication?: string): OfficialDocument[] {
  const lowered = message.toLowerCase()
  const queryTokens = new Set(tokens(message))
  const meaningful = [...queryTokens].filter((token) => !STOPWORDS.has(token))
  const hasDomainToken = meaningful.some((token) => DOMAIN_TOKENS.has(token))
  const hasDirectKeyword = OFFICIAL_SOURCES.some((source) =>
    source.keywords.some((keyword) => lowered.includes(keyword.toLowerCase())),
  )
  if (preferredApplication) {
    const preferred = OFFICIAL_SOURCES.filter((source) => source.application_ids.includes(preferredApplication))
      .map((source) => {
        const keywordHits = source.keywords.filter((keyword) => lowered.includes(keyword.toLowerCase())).length
        const keywordTokens = new Set(source.keywords.flatMap(tokens))
        const overlap = [...queryTokens].filter((token) => keywordTokens.has(token)).length
        return { source, score: keywordHits * 3 + overlap * 2 }
      })
      .sort((left, right) => right.score - left.score)
    if (preferred.length) return preferred.slice(0, 3).map((item) => item.source)
  }
  if (!hasDomainToken && !hasDirectKeyword) return []
  const scored = OFFICIAL_SOURCES.map((source) => {
    const keywordHits = source.keywords.filter((keyword) => lowered.includes(keyword.toLowerCase())).length
    const keywordTokens = new Set(source.keywords.flatMap(tokens))
    const sourceTokens = new Set(tokens(source.excerpt))
    const applicationTokens = new Set(source.application_ids.flatMap(tokens))
    let overlap = 0
    let domainHits = 0
    let applicationHits = 0
    let strongOverlap = 0
    let textOverlap = 0
    for (const token of meaningful) {
      if (keywordTokens.has(token)) overlap += 1
      if (DOMAIN_TOKENS.has(token) && keywordTokens.has(token)) domainHits += 1
      if (applicationTokens.has(token)) applicationHits += 1
      if (token.length > 2 && keywordTokens.has(token)) strongOverlap += 1
      if (sourceTokens.has(token)) textOverlap += 1
    }
    return {
      source,
      keywordHits,
      domainHits,
      applicationHits,
      strongOverlap,
      score: applicationHits * 8 + domainHits * 4 + keywordHits * 3 + overlap + textOverlap * 0.5,
    }
  })
    .filter((item) => item.score > 0 && (item.keywordHits > 0 || item.domainHits > 0 || item.applicationHits > 0 || item.strongOverlap >= 2))
    .sort((left, right) => right.score - left.score)
  return scored.slice(0, 3).map((item) => item.source)
}

function stringList(value: unknown, fallback: string[]): string[] {
  const items = Array.isArray(value) ? value.map(text).filter(Boolean) : []
  return items.length ? items : fallback
}

function sectionList(value: unknown, sources: OfficialDocument[]): AssistantSection[] {
  const sections: AssistantSection[] = []
  if (Array.isArray(value)) {
    for (const item of value) {
      if (!item || typeof item !== 'object') continue
      const record = item as Record<string, unknown>
      const items = stringList(record.items, [])
      if (items.length) sections.push({ title: text(record.title) || 'Official guidance', items })
    }
  }
  if (sections.length || !sources.length) return sections
  return [{ title: 'Official guidance', items: sources.map((source) => source.excerpt) }]
}

function shortSocialReply(message: string, language: Language): AssistantReply | null {
  const value = message.toLowerCase().trim()
  const greeting = /^(hi|hey|hello|what'?s up|whats up|sup|how'?s it going|good morning|good afternoon|good evening|నమస్తే|నమస్కారం|హలో|नमस्ते|नमस्कार)[.!?\s]*$/.test(value)
  const capability = /do you know english|can you speak english|do you understand english|which languages|what languages|ఇంగ్లీష్ తెలుసా|ఏ భాషలు|अंग्रेज़ी जानते|कौन सी भाषाएं|कौन सी भाषाएँ/.test(value)
  const identity = /who are you|what are you|what'?s your name|what is your name|whats ur name|your name\??$|tell me your name|introduce yourself|who (made|created|built|developed) you|are you (a |an )?(bot|robot|human|ai|machine|real person)|what can you do|how can you help|what do you do|మీరు ఎవరు|మీరు ఏమిటి|మీ పేరు|నీ పేరు|నువ్వు ఎవరు|మిమ్మల్ని ఎవరు|మీరు ఏమి చేయగలరు|ఏం చేయగలవు|आप कौन हैं|आप क्या हैं|आपका नाम|तुम्हारा नाम|तेरा नाम|तुम कौन|आपको किसने|आप क्या कर सकते|तुम क्या कर सकते/.test(value)
  const thanks = /^(thanks|thank you|ధన్యవాదాలు|థ్యాంక్స్|धन्यवाद)[.!?\s]*$/.test(value)
  const howAreYou = /how are you|ఎలా ఉన్నారు|आप कैसे हैं/.test(value)
  const correction = /why (are|do|dont|don't) you always|always talking|stop talking about|just answer|answer (me|my question)|answer simply|simple answer|too much information|unnecessary information|why the hell|not answering|don't talk about|ఎప్పుడూ చెబుతున్నారు|అనవసరమైన సమాచారం|సమాధానం చెప్పు|సింపుల్ గా|हमेशा बोल|हमेशा बता|जवाब दो|सीधा उत्तर|बहुत जानकारी|गैरजरूरी जानकारी/.test(value)

  if (!greeting && !capability && !identity && !thanks && !howAreYou && !correction) return null

  const intro =
    correction
      ? language === 'Telugu'
        ? 'క్షమించండి. ఏదైనా అడగండి, నేను సంక్షిప్తంగా నేరుగా సమాధానం ఇస్తాను.'
        : language === 'Hindi'
          ? 'माफ़ कीजिए। कुछ भी पूछिए, मैं सीधे और संक्षिप्त उत्तर दूँगा.'
          : 'Sorry about that. Ask me anything and I will answer directly and briefly.'
      : greeting || howAreYou
      ? language === 'Telugu'
        ? 'నమస్తే! నేను బాగున్నాను, మీకు ఎలా సహాయం చేయాలి?'
        : language === 'Hindi'
          ? 'नमस्ते! मैं ठीक हूँ, आपकी क्या मदद कर सकता हूँ?'
          : 'Hello! I am doing well. How can I help you?'
      : capability
        ? language === 'Telugu'
          ? 'అవును, నేను ఇంగ్లీష్, తెలుగు, హిందీలో సహాయం చేయగలను.'
          : language === 'Hindi'
            ? 'हाँ, मैं अंग्रेज़ी, तेलुगु और हिंदी में मदद कर सकता हूँ.'
            : 'Yes, I can help in English, Telugu and Hindi.'
        : identity
          ? language === 'Telugu'
            ? 'నా పేరు FormEase సహాయక్. ఆధార్, పాన్, పాస్‌పోర్ట్ వంటి ఫారమ్‌లను మీతో కలిసి, తెలుగు, హిందీ లేదా ఇంగ్లీష్‌లో, మాటతో నింపడానికి సహాయం చేస్తాను. ఏ ఫారమ్ కావాలో చెప్పండి.'
            : language === 'Hindi'
              ? 'मेरा नाम FormEase सहायक है। मैं आधार, पैन, पासपोर्ट जैसे फ़ॉर्म आपके साथ हिंदी, तेलुगु या अंग्रेज़ी में बोलकर भरने में मदद करता हूँ। बताइए कौन सा फ़ॉर्म भरना है।'
              : 'I am FormEase Sahayak, your form-filling assistant. I help you fill forms like Aadhaar, PAN and passport by voice, in English, Telugu or Hindi. Just tell me which form you need.'
          : language === 'Telugu'
            ? 'ఖచ్చితంగా, ఇంకేం కావాలి?'
            : language === 'Hindi'
              ? 'ज़रूर, और क्या चाहिए?'
              : 'You are welcome. What else do you need?'

  return {
    intro,
    sections: [],
    note: '',
    suggested: [],
    engine: 'direct-reply',
    sourceCount: 0,
    sources: [],
    refusal_receipt: null,
    language,
    model: 'direct-reply',
    emotion: greeting || thanks ? 'happy' : 'neutral',
    tone: 'warm',
    pace: 1,
  }
}

function directAssistantReply(intro: string, language: Language, emotion = 'neutral', pace = 1): AssistantReply {
  return {
    intro,
    sections: [],
    note: '',
    suggested: [],
    engine: 'direct-reply',
    sourceCount: 0,
    sources: [],
    refusal_receipt: null,
    language,
    model: 'direct-reply',
    emotion,
    tone: 'warm',
    pace,
  }
}

function officialFactReply(intro: string, language: Language, source?: AssistantSource): AssistantReply {
  const reply = directAssistantReply(intro, language)
  return source
    ? {
        ...reply,
        sections: [{ title: 'Verified source', items: [source.excerpt] }],
        suggested: [`Check the official ${source.title} page`],
        engine: 'official-fact',
        sourceCount: 1,
        sources: [source],
        model: 'official-fact',
      }
    : reply
}

const PERSONAL_QUESTION = /\bmy (name|number|address|dob|details)\b|\b(password|otp|account number|mobile number|phone number|email address|aadhaar number|pan number|date of birth|home address)\b|నా పేరు|నా గురించి|నా వివరాలు|मेरा नाम|मेरे बारे में|मेरी जानकारी/i

function isPriceQuestion(message: string): boolean {
  return /\b(price|prices|cost|how much|rate|cheap|expensive)\b|ధర|రేటు|ఖర్చు|कीमत|कितनी|कितना|कितने|शुल्क/i.test(message)
}

// Questions addressed to the assistant ("what's your name?", "can you help me?") or about the
// user are conversation, not encyclopedia lookups: searching the web for them gives nonsense.
const CONVERSATIONAL = /\b(you|your|yours|yourself|u|ur|me|my|mine|i|i'm|im)\b|మీరు|మీ\s|నీ\s|నువ్వు|నా\s|నాకు|నేను|आप|तुम|तेरा|मेरा|मेरी|मुझे|मैं/i

function shouldUseLiveWeb(message: string): boolean {
  const value = message.toLowerCase().trim()
  if (PERSONAL_QUESTION.test(value)) return false
  if (CONVERSATIONAL.test(value)) return false
  if (EMAIL_RE.test(value) || PHONE_RE.test(value)) return false
  if (/^(hi|hey|hello|thanks|thank you|ok|okay)[.!?\s]*$/i.test(value)) return false
  return value.length >= 3
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_match, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_match, code) => String.fromCharCode(parseInt(code, 16)))
}

function cleanWebText(value: string): string {
  return text(value)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*|__|`/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function stripHtml(value: string): string {
  return cleanWebText(
    decodeHtml(value)
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<\/(p|div|li|tr|h[1-6]|section|article)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
}

function cleanSearchUrl(value: string): string {
  try {
    const url = new URL(value)
    const target = url.searchParams.get('uddg')
    if (target) return decodeURIComponent(target)
  } catch {
    return value
  }
  return value
}

type WebResult = { title: string; url: string; excerpt: string }

function parseJinaSearchResults(content: string): WebResult[] {
  const lines = content.split('\n')
  const results: WebResult[] = []
  for (let index = 0; index < lines.length; index += 1) {
    const match = lines[index].match(/^## \[(.+?)\]\((.+?)\)\s*$/)
    if (!match) continue
    const url = cleanSearchUrl(match[2]!)
    if (/duckduckgo\.com\/y\.js|ad_domain=/i.test(url)) continue
    const parts: string[] = []
    for (let cursor = index + 1; cursor < Math.min(index + 10, lines.length); cursor += 1) {
      if (/^## \[/.test(lines[cursor]!)) break
      const cleaned = cleanWebText(lines[cursor]!)
      if (!cleaned || /^https?:\/\//i.test(cleaned) || /^Ad Viewing ads/i.test(cleaned)) continue
      parts.push(cleaned)
      if (parts.join(' ').length > 260) break
    }
    const excerpt = parts.join(' ').slice(0, 260)
    if (excerpt) results.push({ title: cleanWebText(match[1]!), url, excerpt })
  }
  return results.slice(0, 5)
}

function parseDuckDuckGoHtml(content: string): WebResult[] {
  const titles = [...content.matchAll(/<a[^>]+class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)]
  const snippets = [...content.matchAll(/<a[^>]+class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>/gi)]
  const results: WebResult[] = []
  for (let index = 0; index < Math.min(titles.length, snippets.length); index += 1) {
    const url = cleanSearchUrl(decodeHtml(titles[index]![1]!))
    if (/duckduckgo\.com\/y\.js|ad_domain=/i.test(url)) continue
    const title = stripHtml(titles[index]![2]!)
    const excerpt = stripHtml(snippets[index]![1]!).slice(0, 260)
    if (title && excerpt) results.push({ title, url, excerpt })
  }
  return results.slice(0, 5)
}

function cleanBingUrl(value: string): string {
  const decoded = decodeHtml(value)
  try {
    const url = new URL(decoded)
    const encoded = url.searchParams.get('u')
    if (encoded?.startsWith('a1')) return atob(encoded.slice(2).replace(/-/g, '+').replace(/_/g, '/'))
    return decoded
  } catch {
    return decoded
  }
}

function parseBingHtml(content: string): WebResult[] {
  const blocks = content.match(/<li class="b_algo"[\s\S]*?<\/li>/gi) ?? []
  const results: WebResult[] = []
  for (const block of blocks) {
    const titleMatch = block.match(/<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i)
    if (!titleMatch) continue
    const snippetMatch = block.match(/<p[^>]*>([\s\S]*?)<\/p>/i)
    const title = stripHtml(titleMatch[2]!)
    const excerpt = snippetMatch ? stripHtml(snippetMatch[1]!).slice(0, 260) : ''
    if (!title || !excerpt) continue
    results.push({ title, url: cleanBingUrl(titleMatch[1]!), excerpt })
  }
  return results.slice(0, 5)
}

function parseBingRss(content: string): WebResult[] {
  const items = content.match(/<item>[\s\S]*?<\/item>/gi) ?? []
  return items
    .map((item) => ({
      title: stripHtml(item.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? ''),
      url: decodeHtml(item.match(/<link>([\s\S]*?)<\/link>/i)?.[1] ?? '').trim(),
      excerpt: stripHtml(item.match(/<description>([\s\S]*?)<\/description>/i)?.[1] ?? '').slice(0, 260),
    }))
    .filter((result) => result.title && result.url && result.excerpt)
    .slice(0, 5)
}

function buildSearchQuery(message: string, wantsPrice: boolean): string {
  if (!wantsPrice) return message
  const subject = message
    .replace(/^(what is|what's|how much is|the)\s+/i, '')
    .replace(/\b(price|prices|cost|rate|of|for|ka|ki)\b/gi, ' ')
    .replace(/(\d)(pro|max|mini|ultra)/gi, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
  return subject ? `"${subject}" price` : message
}

function hasQueryToken(haystack: string, token: string): boolean {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`\\b${escaped}\\b`, 'i').test(haystack)
}

function scoreWebResult(result: WebResult, queryTokens: string[], wantsPrice: boolean): number {
  const haystack = `${result.title} ${result.excerpt}`.toLowerCase()
  const subjectTokens = queryTokens.filter((token) => !/price|cost|rate|how|much|ధర|खर्च|शुल्क|कितने/.test(token))
  if (wantsPrice && subjectTokens.length && !subjectTokens.some((token) => hasQueryToken(haystack, token))) return 0
  let score = queryTokens.reduce((total, token) => total + (token.length > 2 && hasQueryToken(haystack, token) ? (token.length >= 4 ? 2 : 1) : 0), 0)
  if (wantsPrice && /price|cost|rs\b|₹|\$/.test(haystack)) score += 3
  return score
}

async function fetchWebPageLines(url: string, queryTokens: string[], wantsPrice: boolean): Promise<string[]> {
  const subjectTokens = queryTokens.filter((token) => !/price|cost|rate|how|much|ధర|खर्च|शुल्क|कितने/.test(token))
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36' },
      signal: AbortSignal.timeout(12000),
    })
    if (!response.ok) return []
    const content = await response.text()
    const rendered = stripHtml(content)
    const lines = rendered.split('\n').map((line) => cleanWebText(line))
    const flat = cleanWebText(lines.join(' '))
    const contexts: string[] = []
    if (wantsPrice) {
      const priceMatches = [...flat.matchAll(/(?:[$₹]\s?\d[\d,]*|\brs\.?\s?\d[\d,]*)/gi)]
      for (const match of priceMatches.slice(0, 12)) {
        const start = Math.max(0, (match.index ?? 0) - 90)
        const end = Math.min(flat.length, (match.index ?? 0) + match[0].length + 90)
        const context = cleanWebText(flat.slice(start, end))
        if (context.length >= 30 && context.length <= 360) contexts.push(context)
      }
    }
    return [...contexts, ...lines]
      .filter((line) => line.length >= 35 && line.length <= 360 && !/cookie|privacy policy|advertisement|sign up|log in/i.test(line))
      .map((line) => ({
        line,
        score: queryTokens.filter((token) => token.length > 2 && hasQueryToken(line, token)).length
          + (wantsPrice && /[$₹]\s?\d|\brs\.?\s?\d|price|cost/i.test(line) ? 6 : 0),
      }))
      .filter((item) => item.score > 1 && (!wantsPrice
        || !subjectTokens.length
        || subjectTokens.every((token) => hasQueryToken(item.line, token))))
      .sort((left, right) => right.score - left.score)
      .slice(0, 2)
      .map((item) => (item.line.length > 240 ? `${item.line.slice(0, 237).trim()}…` : item.line))
  } catch {
    return []
  }
}

function productBuyUrl(sourceUrl: string, message: string): string | null {
  try {
    const url = new URL(sourceUrl)
    if (!/apple\.com$/i.test(url.hostname.replace(/^www\./, ''))) return null
    const slug = message
      .toLowerCase()
      .replace(/\b(price|prices|cost|rate|of|for|how|much|is|the|buy|in|india)\b/g, ' ')
      .replace(/[^a-z0-9\s-]/g, ' ')
      .trim()
      .replace(/\s+/g, '-')
    if (!slug.startsWith('iphone-')) return null
    const region = url.pathname.match(/^\/[a-z]{2}(?=\/)/i)?.[0] ?? ''
    return `${url.protocol}//${url.host}${region}/shop/buy-iphone/${slug}`
  } catch {
    return null
  }
}

type ProductPrice = { price: string; evidence: string; url: string }
const productPriceCache = new Map<string, ProductPrice>()
const PRICE_CACHE_TTL_MS = 12 * 60 * 60 * 1000

async function readProductPriceCache(env: Env, key: string): Promise<ProductPrice | null> {
  const memory = productPriceCache.get(key)
  if (memory) return memory
  try {
    const row = await env.DB
      .prepare('SELECT payload FROM web_fact_cache WHERE key = ? AND updated_at > ?')
      .bind(`product-price:${key}`, Date.now() - PRICE_CACHE_TTL_MS)
      .first<{ payload: string }>()
    if (!row?.payload) return null
    const parsed = JSON.parse(row.payload) as ProductPrice
    if (!parsed.price || !parsed.url || !parsed.evidence) return null
    productPriceCache.set(key, parsed)
    return parsed
  } catch {
    return null
  }
}

async function writeProductPriceCache(env: Env, key: string, result: ProductPrice): Promise<void> {
  productPriceCache.set(key, result)
  try {
    await env.DB
      .prepare('INSERT OR REPLACE INTO web_fact_cache (key, payload, updated_at) VALUES (?, ?, ?)')
      .bind(`product-price:${key}`, JSON.stringify(result), Date.now())
      .run()
  } catch {
  }
}

async function fetchProductPrice(subject: string, env: Env): Promise<ProductPrice | null> {
  const normalized = subject.toLowerCase().replace(/\s+/g, ' ').trim()
  if (!/^(iphone|ipad|macbook|mac\b|apple watch)/.test(normalized)) return null
  const slug = normalized.replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-')
  if (!slug) return null
  const cached = await readProductPriceCache(env, slug)
  if (cached) return cached
  const url = `https://prices.appleinsider.com/${slug}`
  try {
    let priceContent = ''
    for (const readerUrl of [
      `https://r.jina.ai/http://prices.appleinsider.com/${slug}`,
      `https://r.jina.ai/${url}`,
      `https://r.jina.ai/${url}?source=formeaseai`,
    ]) {
      const response = await fetch(readerUrl, { signal: AbortSignal.timeout(12000) })
      if (!response.ok) continue
      priceContent = await response.text()
      if (priceContent) break
    }
    if (!priceContent) return null
    const lines = priceContent.split('\n').map((line) => cleanWebText(line))
    const priceLine = lines.find((line) => /(prices start at|starts at|starting at|from\s*[$₹])/i.test(line) && /[$₹]\s?\d/.test(line))
      ?? lines.find((line) => /[$₹]\s?\d[\d,]*/.test(line))
    if (!priceLine) return null
    const price = priceLine.match(/[$₹]\s?\d{1,3}(?:,\d{3})*(?:\.\d+)?/)?.[0]
    if (!price) return null
    const result = { price, evidence: priceLine.length > 240 ? `${priceLine.slice(0, 237).trim()}…` : priceLine, url }
    await writeProductPriceCache(env, slug, result)
    return result
  } catch {
    return null
  }
}

async function liveWebReply(message: string, language: Language, env: Env): Promise<AssistantReply | null> {
  if (!shouldUseLiveWeb(message)) return null
  const say = (english: string, telugu: string, hindi: string) =>
    language === 'Telugu' ? telugu : language === 'Hindi' ? hindi : english
  const feeling = detectEmotion(message, [])
  const wantsPrice = isPriceQuestion(message)
  const normalizedMessage = message.replace(/(\d)(pro|max|mini|ultra)/gi, '$1 $2')
  const subjectPhrase = normalizedMessage
    .replace(/^(what is|what are|how much does|how much is|how much|what does|does|do|is|are)\s+/i, '')
    .replace(/\b(price|prices|cost|rate|of|for|how|much|does|is|the|ka|ki)\b|ధర|ఎంత|రేటు|ఖర్చు|कीमत|कितनी|कितना|कितने|शुल्क|की|के|का|है/gi, ' ')
    .replace(/[.?!]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
  const displaySubject = subjectPhrase.replace(/\biphone\b/i, 'iPhone').replace(/\bpro\b/i, 'Pro')
  const queryTokens = tokens(normalizedMessage).filter((token) => !STOPWORDS.has(token) && token.length >= 2)
  if (wantsPrice && subjectPhrase) {
    const productPrice = await fetchProductPrice(subjectPhrase, env)
    if (productPrice) {
      const empathy = feeling.emotion === 'frustrated'
        ? say('Sorry about that — here is the direct answer. ', 'క్షమించండి — నేరుగా సమాధానం ఇక్కడ ఉంది. ', 'माफ़ कीजिए — सीधा उत्तर यह है। ')
        : ''
      return {
        intro: `${empathy}${say(`The ${displaySubject} starts at ${productPrice.price}.`, `${displaySubject} ధర ${productPrice.price} నుంచి మొదలవుతుంది.`, `${displaySubject} की कीमत ${productPrice.price} से शुरू होती है.`)}`,
        sections: [{ title: say('Live price', 'లైవ్ ధర', 'लाइव कीमत'), items: [productPrice.evidence] }],
        note: say('Prices change by seller, storage and region; check the linked page before buying.', 'ధరలు విక్రేత, స్టోరేజ్ మరియు ప్రాంతానుబట్టి మారతాయి; కొనుగోలు చేసే ముందు లింక్ చేసిన పేజీ చూడండి.', 'कीमतें विक्रेता, स्टोरेज और क्षेत्र के अनुसार बदलती हैं; खरीदने से पहले दिए गए पेज पर जाँच लें।'),
        suggested: [say('Ask me about another product.', 'మరో ఉత్పత్తి గురించి అడగండి.', 'किसी दूसरे उत्पाद के बारे में पूछें।')],
        engine: 'live-web',
        sourceCount: 1,
        sources: [{ title: `${displaySubject} price guide`, url: productPrice.url, last_checked: '', excerpt: productPrice.evidence }],
        refusal_receipt: null,
        language,
        model: 'jina-price-free',
        ...feeling,
      }
    }
  }
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
    'Accept-Language': 'en-US,en;q=0.9',
  }
  const searchQuery = buildSearchQuery(message, wantsPrice)
  const url = new URL('https://www.bing.com/search')
  url.searchParams.set('q', searchQuery)
  url.searchParams.set('format', 'rss')
  url.searchParams.set('mkt', 'en-IN')
  url.searchParams.set('setlang', 'en')
  try {
    const response = await fetch(url.toString(), { headers, signal: AbortSignal.timeout(12000) })
    if (!response.ok) return null
    const content = await response.text()
    const rank = (items: WebResult[]) => items
      .map((result) => ({ result, score: scoreWebResult(result, queryTokens, wantsPrice) }))
      .sort((left, right) => right.score - left.score)
    let results = parseBingRss(content)
    let scored = rank(results)
    if ((scored[0]?.score ?? 0) < 1) {
      const altUrl = new URL('https://www.bing.com/search')
      altUrl.searchParams.set('q', normalizedMessage)
      altUrl.searchParams.set('format', 'rss')
      altUrl.searchParams.set('mkt', 'en-IN')
      altUrl.searchParams.set('setlang', 'en')
      const alt = await fetch(altUrl.toString(), { headers, signal: AbortSignal.timeout(12000) })
      if (alt.ok) {
        const altResults = parseBingRss(await alt.text())
        const altScored = rank(altResults)
        if ((altScored[0]?.score ?? 0) > (scored[0]?.score ?? 0)) {
          results = altResults
          scored = altScored
        }
      }
    }
    if ((scored[0]?.score ?? 0) < 1) {
      const htmlUrl = new URL('https://www.bing.com/search')
      htmlUrl.searchParams.set('q', searchQuery)
      const html = await fetch(htmlUrl.toString(), { headers, signal: AbortSignal.timeout(12000) })
      if (html.ok) {
        const htmlResults = parseBingHtml(await html.text())
        const htmlScored = rank(htmlResults)
        if ((htmlScored[0]?.score ?? 0) > (scored[0]?.score ?? 0)) {
          results = htmlResults
          scored = htmlScored
        }
      }
    }
    if ((scored[0]?.score ?? 0) < 1) {
      const ddgUrl = new URL('https://html.duckduckgo.com/html/')
      ddgUrl.searchParams.set('q', searchQuery)
      const ddg = await fetch(ddgUrl.toString(), { headers, signal: AbortSignal.timeout(12000) })
      if (ddg.ok) {
        const ddgResults = parseDuckDuckGoHtml(await ddg.text())
        const ddgScored = rank(ddgResults)
        if ((ddgScored[0]?.score ?? 0) > (scored[0]?.score ?? 0)) {
          results = ddgResults
          scored = ddgScored
        }
      }
    }
    if ((scored[0]?.score ?? 0) < 1) {
      const jinaUrl = new URL('https://r.jina.ai/http://html.duckduckgo.com/html/')
      jinaUrl.searchParams.set('q', searchQuery)
      const jina = await fetch(jinaUrl.toString(), { signal: AbortSignal.timeout(12000) })
      if (jina.ok) {
        const jinaResults = parseJinaSearchResults(await jina.text())
        const jinaScored = rank(jinaResults)
        if ((jinaScored[0]?.score ?? 0) > (scored[0]?.score ?? 0)) {
          results = jinaResults
          scored = jinaScored
        }
      }
    }
    if ((scored[0]?.score ?? 0) < 1) return null
    const ranked = scored.map((item) => item.result)
    const primary = ranked[0]!
    const appleResult = ranked.find((result) => {
      try {
        return /apple\.com$/i.test(new URL(result.url).hostname.replace(/^www\./, ''))
      } catch {
        return false
      }
    })
    const buyUrl = wantsPrice && appleResult ? productBuyUrl(appleResult.url, normalizedMessage) : null
    const urlsToRead = buyUrl ? [buyUrl, primary.url] : [primary.url]
    let pageLines: string[] = []
    for (const pageUrl of urlsToRead) {
      pageLines = await fetchWebPageLines(pageUrl, queryTokens, wantsPrice)
      if (pageLines.length) break
    }
    if (wantsPrice && subjectPhrase) {
      pageLines = pageLines.filter((line) => line.toLowerCase().replace(/\s+/g, ' ').includes(subjectPhrase))
    }
    const items = (pageLines.length ? pageLines : ranked.slice(0, 3).map((result) => result.excerpt))
      .map((item) => (item.length > 240 ? `${item.slice(0, 237).trim()}…` : item))
    const sources = ranked.slice(0, 3).map((result) => ({
      title: result.title,
      url: result.url,
      last_checked: '',
      excerpt: result.excerpt,
    }))
    const empathy = feeling.emotion === 'frustrated'
      ? say('Sorry about that — here is a direct web answer. ', 'క్షమించండి — నేరుగా వెబ్ సమాధానం ఇక్కడ ఉంది. ', 'माफ़ कीजिए — सीधा वेब उत्तर यह है। ')
      : ''
    return {
      intro: `${empathy}${say('Here is what I found on the live web.', 'లైవ్ వెబ్\u200cలో నేను కనుగొన్నది ఇక్కడ ఉంది.', 'मैंने लाइव वेब पर जो पाया वह यह है।')}`,
      sections: [{ title: say('Live web results', 'లైవ్ వెబ్ ఫలితాలు', 'लाइव वेब परिणाम'), items }],
      note: wantsPrice ? say('Prices change by region and seller; verify on the linked page.', 'ధరలు ప్రాంతం మరియు విక్రేతనుబట్టి మారతాయి; లింక్ చేసిన పేజీలో ధృవీకరించండి.', 'कीमतें क्षेत्र और विक्रेता के अनुसार बदलती हैं; दिए गए पेज पर जाँच लें।') : '',
      suggested: [say('Ask me a follow-up question.', 'మరో ప్రశ్న అడగండి.', 'एक और प्रश्न पूछें।')],
      engine: 'live-web',
      sourceCount: sources.length,
      sources,
      refusal_receipt: null,
      language,
      model: 'bing-rss-free',
      ...feeling,
    }
  } catch {
    return null
  }
}

async function generalKnowledgeReply(message: string, language: Language): Promise<AssistantReply | null> {
  if (!shouldUseLiveWeb(message)) return null
  const say = (english: string, telugu: string, hindi: string) =>
    language === 'Telugu' ? telugu : language === 'Hindi' ? hindi : english
  const feeling = detectEmotion(message, [])
  const host = language === 'Telugu' ? 'te.wikipedia.org' : language === 'Hindi' ? 'hi.wikipedia.org' : 'en.wikipedia.org'
  const value = message.toLowerCase().trim()
  const topic = message
    .replace(/[.?!]+$/, '')
    .replace(/^(what is|what are|who is|who are|when is|where is|why is|how does|tell me about|define|explain|meaning of)\s+/i, '')
    .trim() || message
  const attempts: Array<{ kind: 'titles' | 'search'; value: string }> = []
  if (/^(what is|what are|define|explain|tell me about)\b/i.test(value)) attempts.push({ kind: 'titles', value: topic })
  attempts.push({ kind: 'search', value: topic })
  if (topic !== message) attempts.push({ kind: 'search', value: message })
  type WikiPage = { title?: string; extract?: string; fullurl?: string }
  let page: WikiPage | undefined
  try {
    for (const attempt of attempts) {
      const url = new URL(`https://${host}/w/api.php`)
      url.searchParams.set('action', 'query')
      url.searchParams.set('prop', 'extracts|info')
      url.searchParams.set('inprop', 'url')
      url.searchParams.set('exintro', '1')
      url.searchParams.set('explaintext', '1')
      url.searchParams.set('redirects', '1')
      url.searchParams.set('format', 'json')
      url.searchParams.set('origin', '*')
      if (attempt.kind === 'titles') url.searchParams.set('titles', attempt.value)
      else {
        url.searchParams.set('generator', 'search')
        url.searchParams.set('gsrsearch', attempt.value)
        url.searchParams.set('gsrlimit', '1')
      }
      const response = await fetch(url.toString(), {
        headers: { 'User-Agent': 'FormEaseAI-free-assistant/1.0' },
        signal: AbortSignal.timeout(10000),
      })
      if (!response.ok) continue
      const data = await response.json() as { query?: { pages?: Record<string, WikiPage> } }
      const candidate = Object.values(data.query?.pages ?? {})[0]
      if (/may refer to|से तात्पर्य हो सकता है|बहुविकल्पी/i.test(text(candidate?.extract))) continue
      if (text(candidate?.extract)) {
        page = candidate
        break
      }
    }
    const raw = text(page?.extract).replace(/\s+/g, ' ')
    if (!raw) return null
    const answer = raw.length > 520 ? `${raw.slice(0, 497).trim()}…` : raw
    const title = text(page?.title) || 'Wikipedia'
    const sourceUrl = text(page?.fullurl) || `https://${host}/wiki/${encodeURIComponent(title.replace(/\s+/g, '_'))}`
    const empathy = feeling.emotion === 'frustrated'
      ? say('Sorry about that — here is a direct answer. ', 'క్షమించండి — నేరుగా సమాధానం ఇక్కడ ఉంది. ', 'माफ़ कीजिए — सीधा उत्तर यह है। ')
      : feeling.emotion === 'confused'
        ? say('I will keep this simple. ', 'నేను దీన్ని సులభంగా చెబుతాను. ', 'मैं इसे आसान बनाकर बताऊँगा। ')
        : ''
    return {
      intro: `${empathy}${say('Short answer:', 'సంక్షిప్త సమాధానం:', 'संक्षип्त उत्तर:')}`,
      sections: [{ title, items: [answer] }],
      note: '',
      suggested: [say('Ask me a follow-up question.', 'మరో ప్రశ్న అడగండి.', 'एक और प्रश्न पूछें।')],
      engine: 'general-knowledge',
      sourceCount: 1,
      sources: [{ title: `Wikipedia - ${title}`, url: sourceUrl, last_checked: '', excerpt: answer }],
      refusal_receipt: null,
      language,
      model: 'wikipedia-free',
      ...feeling,
    }
  } catch {
    return null
  }
}

function contextReply(
  message: string,
  language: Language,
  facts: Array<{ key: string; value: string }>,
  history: unknown[],
): AssistantReply | null {
  const value = message.toLowerCase().trim()
  const say = (english: string, telugu: string, hindi: string) =>
    language === 'Telugu' ? telugu : language === 'Hindi' ? hindi : english
  const clip = (entry: string, max = 100) => (entry.length > max ? `${entry.slice(0, max).trim()}…` : entry)

  const nameQuestion = /do you (know|remember) my name|what'?s my name|what is my name|tell me my name|నా పేరు తెలుసా|నా పేరు ఏమిటి|मेरा नाम क्या है|मेरा नाम जानते/.test(value)
  if (nameQuestion) {
    const nameFact =
      facts.find(({ key }) => /^(full_)?name$/.test(key.toLowerCase())) ??
      facts.find(({ key }) => /name|పేరు|नाम/.test(key.toLowerCase()) && !/father|business/.test(key.toLowerCase()))
    if (nameFact) return directAssistantReply(say(`Yes, your name is ${clip(nameFact.value)}.`, `మీ పేరు ${clip(nameFact.value)}.`, `हाँ, आपका नाम ${clip(nameFact.value)} है।`), language, 'happy')
    return directAssistantReply(
      say("I don't know your name yet. Tell me your name and I will remember it.", 'నేను మీ పేరు ఇంకా తెలుసుకోలేదు. మీ పేరు చెప్పండి, నేను గుర్తుంచుకుంటాను.', 'मुझे अभी आपका नाम नहीं पता। अपना नाम बताइए, मैं याद रखूँगा।'),
      language,
      'curious',
    )
  }

  const repeatQuestion = /what did i (just )?(say|ask)|what was my last (message|question)|repeat (that|my last)|నేను ఏమి చెప్పాను|मैंने क्या कहा/.test(value)
  if (repeatQuestion) {
    const lastUser = [...history].reverse().find((item) => {
      if (!item || typeof item !== 'object') return false
      const record = item as { role?: unknown; text?: unknown }
      return record.role === 'user' && typeof record.text === 'string' && Boolean(record.text.trim())
    }) as { text: string } | undefined
    if (!lastUser) return directAssistantReply(say('I do not have your previous message.', 'నేను మీ మునుపటి సందేశం చూడలేదు.', 'मेरे पास आपका पिछला संदेश नहीं है।'), language)
    return directAssistantReply(say(`You just said: "${clip(lastUser.text)}."`, `మీరు ఇప్పుడే చెప్పారు: "${clip(lastUser.text)}."`, `आपने अभी कहा: "${clip(lastUser.text)}."`), language, 'curious')
  }

  const aboutQuestion = /what do you know about me|do you remember me|what have i told you|నా గురించి ఏమి తెలుసు|मेरे बारे में क्या जानते/.test(value)
  if (aboutQuestion) {
    if (!facts.length) return directAssistantReply(say("I don't know much about you yet. Tell me your name and I will remember it.", 'నేను మీ గురించి ఇంకా ఎక్కువ తెలుసుకోలేదు. మీ పేరు చెప్పండి.', 'मुझे अभी आपके बारे में ज्यादा नहीं पता। अपना नाम बताइए.'), language, 'curious')
    return directAssistantReply(say(`I know this about you: ${clip(facts.slice(0, 3).map(({ value }) => value).join(', '))}.`, `మీ గురించి నాకు ఇది తెలుసు: ${clip(facts.slice(0, 3).map(({ value }) => value).join(', '))}.`, `मुझे आपके बारे में ये पता है: ${clip(facts.slice(0, 3).map(({ value }) => value).join(', '))}.`), language, 'curious')
  }

  const generic = value.match(/^(?:do you (?:know|remember)|what'?s|what is|tell me) my (.+?)\??$/)
  if (generic) {
    const wanted = generic[1].trim()
    const aliases: Record<string, string[]> = {
      name: ['name'],
      'full name': ['full_name', 'name'],
      phone: ['phone', 'mobile'],
      mobile: ['mobile', 'phone'],
      email: ['email'],
      address: ['address'],
      dob: ['date_of_birth'],
      'date of birth': ['date_of_birth'],
      aadhaar: ['aadhaar'],
      pan: ['pan'],
    }
    const candidates = aliases[wanted] ?? [wanted]
    const fact = facts.find(({ key }) => candidates.some((candidate) => key.toLowerCase().includes(candidate)))
    if (fact) return directAssistantReply(say(`Yes, your ${wanted} is ${clip(fact.value)}.`, `మీ ${wanted} ${clip(fact.value)}.`, `हाँ, आपका ${wanted} ${clip(fact.value)} है।`), language, 'happy')
    return directAssistantReply(say(`I don't know your ${wanted} yet.`, `నేను మీ ${wanted} ఇంకా తెలుసుకోలేదు.`, `मुझे आपका ${wanted} अभी नहीं पता।`), language, 'curious')
  }

  return null
}

function currentFactReply(message: string, language: Language): AssistantReply | null {
  const value = message.toLowerCase().trim()
  const cmQuestion = /\bcm\b|\bchief minister\b|ముఖ్యమంత్రి|సిఎం|సీఎం|मुख्यमंत्री|सीएम/i.test(value)
  if (cmQuestion) {
    const telanganaSource: AssistantSource = {
      title: 'Telangana State Portal - Chief Minister',
      url: 'https://www.telangana.gov.in/government/chief-minister',
      last_checked: '2026-11-30',
      excerpt: 'The Telangana State Portal lists Sri Anumula Revanth Reddy as the Chief Minister.',
    }
    const telangana = /telangana|తెలంగాణ|तेलंगाना/i.test(value)
    if (telangana) {
      return officialFactReply(
        language === 'Telugu'
          ? 'తెలంగాణ ముఖ్యమంత్రి శ్రీ ఎ. రేవంత్ రెడ్డి. ఈ వివరాలు తెలంగాణ ప్రభుత్వ అధికారిక పోర్టల్\u200cలో ఉన్నాయి.'
          : language === 'Hindi'
            ? 'तेलंगाना के मुख्यमंत्री श्री ए. रेवंत रेड्डी हैं। यह जानकारी तेलंगाना सरकार के आधिकारिक पोर्टल पर है।'
            : 'The Chief Minister of Telangana is A. Revanth Reddy. This is listed on the Telangana government official portal.',
        language,
        telanganaSource,
      )
    }
    if (/india|indian|ఇండియా|భారత|भारत/i.test(value)) {
      return directAssistantReply(
        language === 'Telugu'
          ? 'భారతదేశానికి ముఖ్యమంత్రి లేరు; ప్రధాన మంత్రి ఉంటారు. ప్రస్తుత ప్రధాన మంత్రి నరేంద్ర మోదీ.'
          : language === 'Hindi'
            ? 'भारत के मुख्यमंत्री नहीं होते; भारत के प्रधानमंत्री होते हैं। वर्तमान प्रधानमंत्री नरेंद्र मोदी हैं।'
            : 'India does not have a Chief Minister; it has a Prime Minister. The Prime Minister of India is Narendra Modi.',
        language,
      )
    }
    return officialFactReply(
      language === 'Telugu'
        ? 'ఏ రాష్ట్ర ముఖ్యమంత్రిని అడుగుతున్నారు? మీరు తెలంగాణ అడిగితే, ముఖ్యమంత్రి శ్రీ ఎ. రేవంత్ రెడ్డి.'
        : language === 'Hindi'
          ? 'आप किस राज्य के मुख्यमंत्री के बारे में पूछ रहे हैं? अगर तेलंगाना पूछ रहे हैं, तो मुख्यमंत्री श्री ए. रेवंत रेड्डी हैं।'
          : "Which state's Chief Minister do you mean? If you mean Telangana, the Chief Minister is A. Revanth Reddy.",
      language,
      telanganaSource,
    )
  }
  const facts: Array<{ test: RegExp; english: string; telugu: string; hindi: string }> = [
    {
      test: /(?:who is|who's) (?:the )?(?:prime minister of india|pm of india)|(?:india|indian) (?:prime minister|pm)/,
      english: 'The Prime Minister of India is Narendra Modi.',
      telugu: 'భారత ప్రధాన మంత్రి నరేంద్ర మోదీ.',
      hindi: 'भारत के प्रधानमंत्री नरेंद्र मोदी हैं।',
    },
    {
      test: /(?:who is|who's) (?:the )?president of india|indian president/,
      english: 'The President of India is Droupadi Murmu.',
      telugu: 'భారత రాష్ట్రపతి ద్రౌపది ముర్ము.',
      hindi: 'भारत की राष्ट्रपति द्रौपदी मुर्मू हैं।',
    },
  ]
  const match = facts.find(({ test }) => test.test(value))
  if (!match) return null
  const intro = language === 'Telugu' ? match.telugu : language === 'Hindi' ? match.hindi : match.english
  return directAssistantReply(intro, language, 'neutral')
}

function detectEmotion(message: string, history: unknown[]): { emotion: string; tone: string; pace: number } {
  const previous = [...history].reverse().find((item) => {
    if (!item || typeof item !== 'object') return false
    const record = item as { role?: unknown; text?: unknown }
    return record.role === 'user' && typeof record.text === 'string'
  }) as { text: string } | undefined
  const value = `${previous?.text ?? ''} ${message}`.toLowerCase()
  if (/\b(worried|nervous|anxious|scared|afraid|mistake|what if|will i miss|rejected|rejection|panic)\b|భయ|ఆందోళ|చింత|తిరస్కర|భయపడ|घबरा|डर|अस्वीकृत|चिंता/.test(value)) return { emotion: 'worried', tone: 'gentle', pace: 0.85 }
  if (/\b(frustrated|angry|annoyed|useless|again and again|wtf|messed up|wrong answer|not working|still wrong)\b|ఇబ్బంది|చిరక|తప్పుగా|మళ్లీ|నిరాశ|गुस्सा|परेशान|गलत|बार बार/.test(value)) return { emotion: 'frustrated', tone: 'calm', pace: 0.88 }
  if (/\b(sad|stuck|hopeless)\b|దుఃఖ|నిరాశ|उदास|असहाय/.test(value)) return { emotion: 'sad', tone: 'gentle', pace: 0.85 }
  if (/\b(urgent|quickly|asap|today|deadline|last date|running out of time|immediately)\b|తొందర|గడువు|చివరి తేదీ|जल्दी|आज|अंतिम तिथि|तुरंत/.test(value)) return { emotion: 'urgent', tone: 'direct', pace: 1.1 }
  if (/\b(confused|don't understand|do not understand|not clear|not understanding|explain|what do you mean|clarify)\b|అర్థం కావ|స్పష్టంగా|ఏమిటి|समझ नहीं|स्पष्ट|समझाना/.test(value)) return { emotion: 'confused', tone: 'encouraging', pace: 0.9 }
  if (/\b(thanks|thank you|great|happy|good)\b|ధన్యవాదాలు|संतोष|धन्यवाद/.test(value)) return { emotion: 'happy', tone: 'warm', pace: 1 }
  return { emotion: 'neutral', tone: 'warm', pace: 1 }
}

function focusedAnswers(sources: OfficialDocument[], intent: 'fees' | 'docs' | 'process' | 'correction' | 'review' | 'deadline' | 'general'): string[] {
  const patterns: Record<typeof intent, RegExp> = {
    fees: /\b(fee|fees|cost|charge|charges|price|rs\b|rebate|non-refundable)\b|ఫీజు|धर|शुल्क/i,
    docs: /\b(document|documents|proof|proofs|papers|checklist|original|copy|acceptable|required)\b|పత్ర|రుజువు|कागजात|दस्तावेज़|प्रमाण/i,
    process: /\b(apply|apply\s+online|online\s+registration|filling|scheduling|appointment|visit|book|steps?)\b|ఎలా|దరఖాస్తు|कैसे|आवेदन|प्रक्रिया/i,
    correction: /\b(correct|correction|change|update|edit|fix|valid|verifiable)\b|మార్చు|सुधार|बदलाव/i,
    review: /\b(review|check|verify|confirm|original|before submit)\b|సమీక్ష|तनिखी|जाँच|समीक्षा/i,
    deadline: /\b(appointment|schedule|scheduling|deadline|timing|acknowledgement|slip|jurisdictional)\b|గడువు|अंतिम तिथि|तारीख/i,
    general: /./,
  }
  const sentences = sources
    .flatMap((source) => source.excerpt.split(/(?:\.|;)\s+/))
    .map((sentence) => sentence.trim())
    .filter(Boolean)
  const matched = sentences.filter((sentence) => patterns[intent].test(sentence))
  const selected = (matched.length ? matched : sentences).slice(0, 2)
  return selected.map((sentence) => (sentence.length > 190 ? `${sentence.slice(0, 187).trim()}…` : sentence))
}

function cacheHash(value: string): string {
  let hash = 0
  for (let index = 0; index < value.length; index += 1) hash = ((hash << 5) - hash + value.charCodeAt(index)) | 0
  return `${Math.abs(hash).toString(36)}-${value.length.toString(36)}`
}

async function readCachedText(env: Env, key: string, ttlMs: number): Promise<string | null> {
  try {
    const row = await env.DB
      .prepare('SELECT payload FROM web_fact_cache WHERE key = ? AND updated_at > ?')
      .bind(key, Date.now() - ttlMs)
      .first<{ payload: string }>()
    return row?.payload || null
  } catch {
    return null
  }
}

async function writeCachedText(env: Env, key: string, payload: string, ttlMs: number): Promise<void> {
  try {
    await env.DB
      .prepare('INSERT OR REPLACE INTO web_fact_cache (key, payload, updated_at) VALUES (?, ?, ?)')
      .bind(key, payload, Date.now() + ttlMs)
      .run()
  } catch {
  }
}

async function freeLlmReply(question: string, language: Language, sources: AssistantSource[], env: Env): Promise<AssistantReply | null> {
  if (question.trim().length < 2) return null
  const say = (english: string, telugu: string, hindi: string) =>
    language === 'Telugu' ? telugu : language === 'Hindi' ? hindi : english
  const feeling = detectEmotion(question, [])
  const cacheKey = `llm:${language}:${cacheHash(question)}`
  const build = (answer: string, model: string): AssistantReply => ({
    intro: `${feeling.emotion === 'frustrated' ? say('Sorry about that — here is the direct answer. ', 'క్షమించండి — నేరుగా సమాధానం ఇక్కడ ఉంది. ', 'माफ़ कीजिए — सीधा उत्तर यह है। ') : ''}${say('Short answer:', 'సంక్షిప్త సమాధానం:', 'संक्षिप्त उत्तर:')}`,
    sections: [{ title: say('Answer', 'సమాధానం', 'उत्तर'), items: [answer] }],
    note: sources.length ? say('I used the official sources linked below where they apply.', 'వీలైన చోట క్రింది అధికారిక వనరులను ఉపయోగించాను.', 'जहाँ लागू हो, मैंने नीचे दिए आधिकारिक स्रोतों का उपयोग किया है।') : '',
    suggested: [say('Ask me a follow-up question.', 'మరో ప్రశ్న అడగండి.', 'एक और प्रश्न पूछें।')],
    engine: 'free-llm',
    sourceCount: sources.length,
    sources: sources.slice(0, 3),
    refusal_receipt: null,
    language,
    model,
    ...feeling,
  })
  const cachedRaw = await readCachedText(env, cacheKey, 24 * 60 * 60 * 1000)
  if (cachedRaw) {
    try {
      const cached = JSON.parse(cachedRaw) as { answer?: unknown; model?: unknown }
      const cachedAnswer = text(cached.answer)
      if (cachedAnswer) return build(cachedAnswer, text(cached.model) || 'free-llm-cached')
    } catch {
    }
  }
  const languageName = language === 'Telugu' ? 'Telugu' : language === 'Hindi' ? 'Hindi' : 'English'
  const context = sources.slice(0, 3).map((source) => `${source.title}: ${source.excerpt}`).join('\n')
  const system = `You are FormEase AI, a warm and concise assistant. Answer the user's exact question directly in ${languageName}. Use the official context when it is relevant and never contradict it. If you are unsure or the question depends on time, place, price or personal data, say so plainly. Do not invent fees, deadlines, links or personal details. Do not use markdown, headings or bullet points. Keep the answer under 120 words.`
  const userContent = context ? `Question: ${question}\n\nOfficial context:\n${context}` : question
  try {
    // Same zero-budget provider chain as the voice agent (Gemini/Groq if configured, then Workers AI).
    // User questions are never sent to unknown third-party "free" endpoints.
    const result = await chat(env, [{ role: 'system', content: system }, { role: 'user', content: userContent }], { maxTokens: 400, temperature: 0.3 })
    const raw = result.text.replace(/\s+/g, ' ').trim()
    if (raw) {
      const answer = raw.length > 900 ? `${raw.slice(0, 877).trim()}…` : raw
      await writeCachedText(env, cacheKey, JSON.stringify({ answer, model: result.model }), 24 * 60 * 60 * 1000)
      return build(answer, result.model)
    }
  } catch {
  }
  return null
}

function deterministicAssistantReply(
  message: string,
  contextMessage: string,
  language: Language,
  sources: OfficialDocument[],
  facts: Array<{ key: string; value: string }>,
  history: unknown[],
): AssistantReply {
  const say = (english: string, telugu: string, hindi: string) =>
    language === 'Telugu' ? telugu : language === 'Hindi' ? hindi : english
  const clip = (entry: string, max = 90) => (entry.length > max ? `${entry.slice(0, max).trim()}…` : entry)
  const feeling = detectEmotion(message, history)
  const value = message.toLowerCase().trim()
  const contextValue = contextMessage.toLowerCase().trim()
  const lastUser = [...history].reverse().find((item) => {
    if (!item || typeof item !== 'object') return false
    const record = item as { role?: unknown; text?: unknown }
    return record.role === 'user' && typeof record.text === 'string' && Boolean(record.text.trim())
  }) as { text: string } | undefined
  const followUp = /^(tell me more|continue|go on|what next|next|ok|okay|and|then)$/.test(value)
  const empathy =
    feeling.emotion === 'worried'
      ? say('Do not worry — ', 'చింతించకండి — ', 'चिंता मत कीजिए — ')
      : feeling.emotion === 'frustrated'
        ? say('Sorry about that — I will be direct. ', 'క్షమించండి — నేను సంక్షిప్తంగా చెబుతాను. ', 'माफ़ कीजिए — मैं सीधे बताऊँगा। ')
        : feeling.emotion === 'urgent'
          ? say('Here is the quickest safe step — ', 'ఇదే వేగవంతమైన సురక్షితమైన చర్య — ', 'यह सबसे तेज़ सुरक्षित कदम — ')
          : feeling.emotion === 'confused'
            ? say('I will keep this simple — ', 'నేను దీన్ని సులభంగా చెబుతాను — ', 'मैं इसे आसान बनाकर बताऊँगा — ')
            : feeling.emotion === 'sad'
              ? say('I am sorry this is difficult — ', 'ఇది కష్టమని నాకు తెలుసు — ', 'मुझे पता है यह मुश्किल है — ')
              : ''
  const context = followUp && lastUser
    ? say(`Continuing from "${clip(lastUser.text)}", `, `మీ మునుపటి ప్రశ్న "${clip(lastUser.text)}" కొనసాగిస్తూ, `, `"${clip(lastUser.text)}" को जारी रखते हुए, `)
    : ''
  const asksAboutSavedInfo = /my (?:name|details|phone|mobile|email|address|dob|date of birth|pan|aadhaar)|what do you know about me|do you (?:know|remember) me|what have i told you|saved facts|remember my|నా పేరు|నా గురించి|నా వివరాలు|मेरा नाम|मेरे बारे में|मेरी जानकारी|याद रख/.test(value)
  const knownContext = asksAboutSavedInfo && facts.length
    ? say(`I will also remember the details you shared: ${clip(facts.slice(0, 3).map(({ value }) => value).join(', '))}. `, `మీరు పంచుకున్న వివరాలను నేను గుర్తుంచుకుంటాను: ${clip(facts.slice(0, 3).map(({ value }) => value).join(', '))}. `, `मैं आपकी साझा की हुई जानकारी याद रखूँगा: ${clip(facts.slice(0, 3).map(({ value }) => value).join(', '))}. `)
    : ''
  const asksFees = /\b(fee|fees|cost|price|charges?|concession|rebate)\b|ఫీజు|ధర|ఖర్చు|शुल्क|कितने|कimat/i.test(value)
  const asksDocs = /\b(documents?|proof|papers?|checklist)\b|\b(required|needed)\b.*\b(documents?|proof|papers?)\b|పత్ర|రుజువు|कागजात|दस्तावेज़|प्रमाण/i.test(value)
  const asksProcess = /\b(how|apply|application|process|steps?|procedure|start|book|appointment)\b|ఎలా|దరఖాస్తు|అపాయింట్\u200cమెంట్|कैसे|आवेदन|प्रक्रिया|अपॉइंटमेंट/i.test(value)
  const asksCorrection = /\b(correct|correction|wrong|mistake|change|update|edit|fix)\b|తప్పు|మార్చు|సరిదిద్ద|गलत|सुधार|बदलाव/i.test(value)
  const asksReview = /\b(review|check|verify|before submit|final)\b|సమీక్ష|తనిఖీ|जाँच|समीक्षा|जमा करने से पहले/i.test(value)
  const asksDeadline = /\b(deadline|last date|timing|when|miss|appointment)\b|గడువు|अंतिम तिथि|तारीख/i.test(value)
  const firstSource = sources[0]
  const topicLabels: Record<string, [string, string, string]> = {
    passport: ['passport', 'పాస్\u200cపోర్ట్', 'पासपोर्ट'],
    'learning-driving-licence': ['learner licence', 'లర్నర్ లైసెన్స్', 'लर्नर लाइसेंस'],
    'aadhaar-card': ['Aadhaar', 'ఆధార్', 'आधार'],
    scholarship: ['scholarship', 'స్కాలర్\u200cషిప్', 'छात्रवृत्ति'],
    'bank-account': ['bank account', 'బ్యాంకు ఖాతా', 'बैंक खाता'],
    'gst-registration': ['GST registration', 'జీఎస్టీ రిజిస్ట్రేషన్', 'जीएसटी पंजीकरण'],
  }
  const topicEntry = firstSource ? topicLabels[firstSource.application_ids[0] ?? ''] : undefined
  const topic = topicEntry ? topicEntry[language === 'Telugu' ? 1 : language === 'Hindi' ? 2 : 0] : ''
  const topicPrefix = topic ? say(`for ${topic}, `, `${topic} కోసం, `, `${topic} के लिए, `) : ''
  const prefix = `${empathy}${context}${knownContext}${topicPrefix}`
  const intent: 'fees' | 'docs' | 'process' | 'correction' | 'review' | 'deadline' | 'general' = asksFees
    ? 'fees'
    : asksDocs
      ? 'docs'
      : asksCorrection
        ? 'correction'
      : asksReview
        ? 'review'
        : asksDeadline
          ? 'deadline'
          : asksProcess
            ? 'process'
            : 'general'
  const topicalSources = sources.slice(0, 3)
  const relevantSources = intent === 'fees'
    ? topicalSources.filter((source) => /fee|charge|cost|rebate/i.test(`${source.id} ${source.title} ${source.keywords.join(' ')}`))
    : intent === 'docs'
      ? topicalSources.filter((source) => /document|proof|checklist|required/i.test(`${source.id} ${source.title} ${source.keywords.join(' ')}`))
      : topicalSources
  const answerSources = relevantSources.length ? relevantSources : topicalSources
  const sourceItems = focusedAnswers(answerSources, intent)
  const feeEvidence = intent !== 'fees' || /\b(fee|fees|charge|charges|cost|price|rs\b|rebate)\b|ఫీజు|शुल्क/i.test(answerSources.map((source) => source.excerpt).join(' '))
  let intro: string
  let sections: AssistantSection[]
  let note: string
  let suggested: string[]
  if (followUp) {
    const afterFees = /\b(fee|fees|cost|price|charges?|rebate)\b|ఫీజు|शुल्क/i.test(contextValue)
    intro = `${empathy}${context}${knownContext}${topicPrefix}${afterFees
      ? say('do you also need the document checklist or the application steps?', 'పత్రాల జాబితా లేదా దరఖాస్తు దశలు కూడా కావాలా?', 'क्या आपको दस्तावेज़ों की सूची या आवेदन के चरण भी चाहिए?')
      : say('what would you like to know next?', 'తర్వాత ఏమి తెలుసుకోవాలనుకుంటున్నారు?', 'आगे आप क्या जानना चाहेंगे?')}`
    sections = [{
      title: say('Choose one next step', 'తదుపరి ఒక అడుగును ఎంచుకోండి', 'अगला एक कदम चुनें'),
      items: [
        say('Ask for documents, fees, or step-by-step application guidance.', 'పత్రాలు, రుసుములు లేదా దశల వారీ దరఖాస్తు మార్గదర్శకత కోసం అడగండి.', 'दस्तावेज़, शुल्क या चरण-दर-चरण आवेदन मार्गदर्शिका माँगें।'),
        say('I will keep the same topic in mind.', 'నేను అదే అంశాన్ని గుర్తుంచుకుంటాను.', 'मैं उसी विषय को ध्यान में रखूँगा।'),
      ],
    }]
    note = ''
    suggested = [
      say('What documents do I need?', 'నాకు ఏ పత్రాలు కావాలి?', 'मुझे कौन से दस्तावेज़ चाहिए?'),
      say('What are the fees?', 'రుసుములు ఎంత?', 'शुल्क कितने हैं?'),
      say('What are the steps?', 'దశలు ఏమిటి?', 'चरण क्या हैं?'),
    ]
  } else if (!sources.length) {
    intro = `${empathy}${context}${knownContext}${say('I can help, but I need one detail first.', 'నేను సహాయం చేయగలను, కానీ ముందు ఒక వివరం కావాలి.', 'मैं मदद कर सकता हूँ, लेकिन पहले एक जानकारी चाहिए.')}`
    sections = [{
      title: say('Tell me the task', 'కార్యాన్ని చెప్పండి', 'कार्य बताइए'),
      items: [
        say('Which form, document or application do you mean?', 'మీరు ఏ ఫారమ్, పత్రం లేదా దరఖాస్తు గురించి అడుగుతున్నారు?', 'आप किस फ़ॉर्म, दस्तावेज़ या आवेदन के बारे में पूछ रहे हैं?'),
        say('Ask in English, Telugu or Hindi; I will answer in the same language.', 'ఇంగ్లీష్, తెలుగు లేదా హిందీలో అడగండి; నేను అదే భాషలో సమాధానం ఇస్తాను.', 'अंग्रेज़ी, तेलुगु या हिंदी में पूछें; मैं उसी भाषा में उत्तर दूँगा।'),
      ],
    }]
    note = say('I will guide one step at a time and will never mark anything as submitted.', 'నేను ఒక్కొక్క అడుగుగా మార్గనిర్దేశం చేస్తాను మరియు ఎప్పుడూ సమర్పించినట్టు చూపను.', 'मैं एक-एक कदम पर मार्गदर्शन करूँगा और कभी कुछ जमा नहीं करूँगा।')
    suggested = [
      say('I need help with a passport', 'నాకు పాస్\u200cపోర్ట్\u200cలో సహాయం కావాలి', 'मुझे पासपोर्ट में मदद चाहिए'),
      say('What documents are needed for Aadhaar?', 'ఆధార్\u200cకు ఏ పత్రాలు కావాలి?', 'आधार के लिए कौन से दस्तावेज़ चाहिए?'),
    ]
  } else if (asksFees && !feeEvidence) {
    intro = `${prefix}${say('I do not have a verified fee amount in the official sources.', 'అధికారిక వనరుల్లో ధృవీకరించిన రుసుము మొత్తం నాకు లేదు.', 'मेरे पास आधिकारिक स्रोतों में सत्यापित शुल्क राशि नहीं है।')}`
    sections = [{ title: say('Check official charges', 'అధికారిక రుసుములను తనిఖీ చేయండి', 'आधिकारिक शुल्क जाँचें'), items: [say('Open the linked official page to confirm the current charge before paying.', 'చెల్లింపు ముందు ప్రస్తుత రుసుమును ధృవీకరించడానికి లింక్ చేసిన అధికారిక పేజీని తెరవండి.', 'भुगतान से पहले वर्तमान शुल्क की पुष्टि के लिए दिए गए आधिकारिक पेज पर जाएँ।')] }]
    note = ''
    suggested = sources.slice(0, 1).map((source) => `Check the official ${source.title} page`)
  } else if (asksFees) {
    intro = `${prefix}${say('here is the official fee information.', 'అధికారిక రుసుము వివరాలు ఇక్కడ ఉన్నాయి.', 'यहाँ आधिकारिक शुल्क की जानकारी है।')}`
    sections = [{ title: say('Official fees', 'అధికారిక రుసుములు', 'आधिकारिक शुल्क'), items: sourceItems }]
    note = ''
    suggested = sources.slice(0, 1).map((source) => `Check the official ${source.title} page`)
  } else if (asksDocs) {
    intro = `${prefix}${say('here are the official document requirements.', 'అధికారిక పత్ర అవసరాలు ఇక్కడ ఉన్నాయి.', 'यहाँ आधिकारिक दस्तावेज़ आवश्यकताएँ हैं।')}`
    sections = [{ title: say('Documents and proofs', 'పత్రాలు మరియు రుజువులు', 'दस्तावेज़ और प्रमाण'), items: sourceItems }]
    note = ''
    suggested = [say('What are the fees?', 'రుసుములు ఎంత?', 'शुल्क कितने हैं?'), say('What are the steps?', 'దశలు ఏమిటి?', 'चरण क्या हैं?')]
  } else if (asksCorrection) {
    intro = `${prefix}${say('here is the safe way to correct or update the entry.', 'అంశాన్ని సరిదిద్దడానికి లేదా మార్చడానికి సురక్షితమైన పద్ధతి ఇదే.', 'प्रविष्टि सुधारने या बदलने का सुरक्षित तरीका यह है।')}`
    sections = [{ title: say('Correction guidance', 'సరిదిద్దే మార్గదర్శకత', 'सुधार मार्गदर्शिका'), items: sourceItems }]
    note = ''
    suggested = [say('How do I review my answers?', 'నా సమాధానాలను ఎలా పరిశీలించాలి?', 'मेरे उत्तरों की समीक्षा कैसे करूँ?')]
  } else if (asksDeadline) {
    intro = `${prefix}${say('here is the official timing guidance.', 'అధికారిక సమయ మార్గదర్శకత ఇక్కడ ఉంది.', 'यहाँ आधिकारिक समय मार्गदर्शिका है।')}`
    sections = [{ title: say('Timing and appointment', 'సమయం మరియు అపాయింట్\u200cమెంట్', 'समय और अपॉइंटमेंट'), items: sourceItems }]
    note = ''
    suggested = [say('What documents do I need?', 'నాకు ఏ పత్రాలు కావాలి?', 'मुझे कौन से दस्तावेज़ चाहिए?')]
  } else if (asksReview || asksProcess) {
    intro = `${prefix}${say('here is the official step-by-step guidance.', 'అధికారిక దశల వారీ మార్గదర్శకత ఇక్కడ ఉంది.', 'यहाँ आधिकारिक चरण-दर-चरण मार्गदर्शिका है।')}`
    sections = [{ title: say('Steps and checks', 'దశలు మరియు తనిఖీలు', 'चरण और जाँचें'), items: sourceItems }]
    note = ''
    suggested = [say('What documents do I need?', 'నాకు ఏ పత్రాలు కావాలి?', 'मुझे कौन से दस्तावेज़ चाहिए?')]
  } else {
    intro = `${prefix}${say('here is the relevant official guidance.', 'సంబంధిత అధికారిక మార్గదర్శకత ఇక్కడ ఉంది.', 'यहाँ संबंधित आधिकारिक मार्गदर्शिका है।')}`
    sections = [{ title: say('Official guidance', 'సంబంధిత అధికారిక మార్గదర్శకత', 'संबंधित आधिकारिक मार्गदर्शिका'), items: sourceItems }]
    note = ''
    suggested = sources.slice(0, 1).map((source) => `Check the official ${source.title} page`)
  }
  intro = `${intro.charAt(0).toUpperCase()}${intro.slice(1)}`
  return {
    intro,
    sections,
    note,
    suggested,
    engine: 'deterministic-fallback',
    sourceCount: sources.length,
    sources: sources.map(({ title, url, last_checked, excerpt }) => ({ title, url, last_checked, excerpt })),
    refusal_receipt: null,
    language,
    model: 'deterministic-fallback',
    ...feeling,
  }
}

function formatZonedTime(now: Date, zone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
    timeZoneName: 'shortOffset',
  }).formatToParts(now)
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? ''
  return `${part('hour')}:${part('minute')}:${part('second')} ${part('dayPeriod')} ${part('timeZoneName')}, ${part('weekday')}, ${part('month')} ${part('day')}, ${part('year')}`
}

function extractTimePlace(message: string): string {
  return message
    .replace(/^(what is|what's|whats|tell me|give me|show me|can you tell me|please tell me|do you know)\s+/i, '')
    .replace(/\b(current|exact|right now|now|today)\b/gi, ' ')
    .replace(/\b(time|date|day)\b/gi, ' ')
    .replace(/\b(in|at|for|of|from)\b/gi, ' ')
    .replace(/^(the|a|an)\s+/i, '')
    .replace(/[.?!,]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
}

async function normalizePlaceForGeocoding(place: string, env: Env): Promise<string> {
  const normalizedPlace = place.toLowerCase()
  const cacheKey = `geo:${cacheHash(normalizedPlace)}`
  const cached = await readCachedText(env, cacheKey, 7 * 24 * 60 * 60 * 1000)
  if (cached) return cached
  const aliases: Record<string, string> = {
    usa: 'Washington, US',
    'united states': 'Washington, US',
    america: 'Washington, US',
    uk: 'London, GB',
    'united kingdom': 'London, GB',
    uae: 'Abu Dhabi, AE',
  }
  const fallback = aliases[normalizedPlace] || place
  if (aliases[normalizedPlace]) return fallback
  try {
    const result = await chat(env, [
      { role: 'system', content: 'You normalize place names for a geocoding API. Reply with only a geocoding search string. If the input is a country, reply with its capital city and ISO alpha-2 country code as "City, CC". If it is a city or region, reply with just the place name in English. No explanation.' },
      { role: 'user', content: place },
    ], { maxTokens: 30, temperature: 0, timeoutMs: 8000 })
    const answer = result.text.replace(/\s+/g, ' ').trim()
    if (answer && answer.length <= 80) {
      await writeCachedText(env, cacheKey, answer, 7 * 24 * 60 * 60 * 1000)
      return answer
    }
  } catch {
  }
  return fallback
}

async function resolveTimeZone(place: string, env: Env): Promise<{ label: string; zone: string } | null> {
  try {
    const search = await normalizePlaceForGeocoding(place, env)
    const geoUrl = new URL('https://geocoding-api.open-meteo.com/v1/search')
    geoUrl.searchParams.set('name', search)
    geoUrl.searchParams.set('count', '1')
    geoUrl.searchParams.set('language', 'en')
    geoUrl.searchParams.set('format', 'json')
    const geoResponse = await fetch(geoUrl.toString(), { signal: AbortSignal.timeout(10000) })
    if (!geoResponse.ok) return null
    const geoData = await geoResponse.json() as {
      results?: Array<{ name?: unknown; admin1?: unknown; country?: unknown; timezone?: unknown; latitude?: unknown; longitude?: unknown }>
    }
    const result = geoData.results?.[0]
    if (!result) return null
    const label = [text(result.name), text(result.admin1), text(result.country)].filter(Boolean).join(', ')
    const zone = text(result.timezone)
    if (zone) return { label: label || search, zone }
    const latitude = Number(result.latitude)
    const longitude = Number(result.longitude)
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
    const forecastUrl = new URL('https://api.open-meteo.com/v1/forecast')
    forecastUrl.searchParams.set('latitude', String(latitude))
    forecastUrl.searchParams.set('longitude', String(longitude))
    forecastUrl.searchParams.set('current', 'temperature_2m')
    forecastUrl.searchParams.set('timezone', 'auto')
    const forecastResponse = await fetch(forecastUrl.toString(), { signal: AbortSignal.timeout(10000) })
    if (!forecastResponse.ok) return null
    const forecastData = await forecastResponse.json() as { timezone?: unknown }
    const forecastZone = text(forecastData.timezone)
    return forecastZone ? { label: label || search, zone: forecastZone } : null
  } catch {
    return null
  }
}

async function currentTimeReply(message: string, language: Language, env: Env): Promise<AssistantReply | null> {
  const value = message.toLowerCase()
  const asksTime = /\b(time|date)\b|సమయం|టైమ్|तारीख|समय|वक्त/i.test(value)
  if (!asksTime || /sunrise|sunset|సూర్యోదయ|సూర్యాస్తమయ|सूर्योदय|सूर्यास्त/i.test(value)) return null
  const say = (english: string, telugu: string, hindi: string) =>
    language === 'Telugu' ? telugu : language === 'Hindi' ? hindi : english
  const place = extractTimePlace(message)
  const resolved = place ? await resolveTimeZone(place, env) : null
  const zone = resolved?.zone ?? 'UTC'
  const label = resolved?.label ?? say('UTC', 'యుటిసి', 'यूटीसी')
  return {
    intro: `${say('Current time in', 'ప్రస్తుత సమయం', 'वर्तमान समय')} ${label}:`,
    sections: [{ title: say('Time now', 'ఇప్పటి సమయం', 'अभी समय'), items: [formatZonedTime(new Date(), zone)] }],
    note: place
      ? say(`Resolved "${place}" with free geocoding and time-zone data.`, `"${place}" ను ఉచిత జియోకోడింగ్ మరియు సమయ మండల డేటాతో గుర్తించాను.`, `"${place}" को निःशुल्क जियोकोडिंग और समयक्षेत्र डेटा से पहचाना है।`)
      : say('Tell me a city or country if you need local time.', 'స్థానిక సమయం కావాలంటే నగరం లేదా దేశం చెప్పండి.', 'स्थानीय समय के लिए शहर या देश बताएँ।'),
    suggested: [say('Ask time for another place.', 'మరో ప్రాంతంలో సమయం అడగండి.', 'किसी दूसरे स्थान का समय पूछें।')],
    engine: 'current-time',
    sourceCount: 0,
    sources: [],
    refusal_receipt: null,
    language,
    model: 'open-meteo-geocoding',
  }
}

async function assistant(request: Request, env: Env): Promise<Response> {
  const user = (await currentUser(env, request)) ?? guestUser()
  const body = await readJson<{ message?: unknown; language?: unknown; history?: unknown; model?: unknown }>(request)
  const message = text(body.message)
  if (!message) return fail(400, 'Message is required')

  const language = validLanguage(body.language) ? body.language : normalizeLanguage(user.preferred_language || 'English')
  const history = Array.isArray(body.history) ? body.history.slice(-8) : []
  const savedFacts = await listRecords<{ key?: unknown; value?: unknown }>(env, user.id, 'facts').catch(() => [])
  const factPairs = savedFacts
    .flatMap((fact) => {
      const key = text(fact.key)
      const value = text(fact.value)
      return key && value ? [{ key, value }] : []
    })
    .slice(0, 10)
  if (user.id !== 'guest' && user.full_name && user.full_name !== 'Guest' && !factPairs.some(({ key }) => /^(full_)?name$/.test(key.toLowerCase()))) {
    factPairs.unshift({ key: 'full_name', value: user.full_name })
  }
  const facts = factPairs.map(({ key, value }) => `${key}: ${value}`)
  const timeReply = await currentTimeReply(message, language, env)
  if (timeReply) return json(timeReply)
  const quickReply = shortSocialReply(message, language) ?? contextReply(message, language, factPairs, history) ?? currentFactReply(message, language)
  if (quickReply) return json(quickReply)
  const isFollowUp = /^(tell me more|continue|go on|what next|next|ok|okay|and|then)$/i.test(message.trim())
  const lastUserText = [...history].reverse().find((item) => {
    if (!item || typeof item !== 'object') return false
    const record = item as { role?: unknown; text?: unknown }
    return record.role === 'user' && typeof record.text === 'string' && Boolean(record.text.trim())
  }) as { text: string } | undefined
  const contextMessage = isFollowUp && lastUserText ? `${lastUserText.text} ${message}` : message
  const preferredApplication = inferApplication(message) ?? inferApplication(lastUserText?.text ?? '')
  const sources = retrieveSources(contextMessage, preferredApplication)
  const fallbackReply = async (): Promise<AssistantReply> => {
    const preferWeb = isPriceQuestion(message) || /\b(latest|news|today|current|now|who won)\b|తాజా|नवीनतम|आज/i.test(message)
    if (preferWeb && !sources.length) {
      const web = await liveWebReply(message, language, env)
      if (web) return web
      const general = await generalKnowledgeReply(message, language)
      if (general) return general
    }
    const generated = await freeLlmReply(contextMessage, language, sources, env)
    if (generated) return generated
    if (!sources.length && !preferWeb) {
      const general = await generalKnowledgeReply(message, language)
      if (general) return general
      const web = await liveWebReply(message, language, env)
      if (web) return web
    }
    return deterministicAssistantReply(message, contextMessage, language, sources, factPairs, history)
  }
  let draft: AssistantDraft | null = null
  let draftModel = ''
  const startForm = detectFormRequest(message)
  try {
    const messages: ChatMessage[] = [{ role: 'system', content: ASSISTANT_SYSTEM }]
    for (const item of history) {
      if (!item || typeof item !== 'object') continue
      const record = item as { role?: unknown; text?: unknown }
      const content = text(record.text)
      if (!content) continue
      messages.push({ role: record.role === 'assistant' ? 'assistant' : 'user', content: content.slice(0, 700) })
    }
    messages.push({
      role: 'user',
      content: JSON.stringify({
        message: contextMessage,
        response_language: language,
        saved_facts: facts,
        official_sources: sources.map((source, index) => ({
          number: index + 1,
          title: source.title,
          url: source.url,
          last_checked: source.last_checked,
          excerpt: source.excerpt,
        })),
      }),
    })
    const result = await chatJsonMessages<AssistantDraft>(env, messages, { maxTokens: 500, temperature: 0.3 })
    draft = result.data
    draftModel = result.model
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    console.error('assistant_ai_failed', detail.slice(0, 300))
  }
  if (!draft) return json({ ...(await fallbackReply()), start_form: startForm })
  const output = draft && typeof draft === 'object' ? draft : {}
  if (!text(output.intro) && sectionList(output.sections, sources).length === 0) {
    return json({ ...(await fallbackReply()), start_form: startForm })
  }
  const emotions = new Set(['neutral', 'happy', 'hopeful', 'calm', 'curious', 'confused', 'worried', 'nervous', 'frustrated', 'sad', 'urgent', 'angry'])
  const detectedEmotion = text(output.emotion).toLowerCase()
  const emotion = emotions.has(detectedEmotion) ? detectedEmotion : 'neutral'
  const tone = text(output.tone) || 'warm'
  const rawPace = Number(output.pace)
  const pace = Number.isFinite(rawPace) ? Math.max(0.85, Math.min(1.15, rawPace)) : 1
  const reply: AssistantReply = {
    intro: text(output.intro),
    sections: sectionList(output.sections, sources),
    note: text(output.note) || (sources.length ? 'Verify the current requirements on the linked official page before submitting.' : ''),
    suggested: stringList(output.suggested, sources.length ? sources.map((source) => `Check the official ${source.title} page`) : []),
    engine: 'workers-ai',
    sourceCount: sources.length,
    sources: sources.map(({ title, url, last_checked, excerpt }) => ({ title, url, last_checked, excerpt })),
    refusal_receipt: null,
    language,
    model: draftModel,
    emotion,
    tone,
    pace,
  }
  return json({ ...reply, start_form: startForm })
}

async function routeApi(request: Request, env: Env, path: string): Promise<Response> {
  if (path === 'health' && request.method === 'GET') {
    const providers = providerStatus(env)
    const active = providers.find((p) => p.available)?.name ?? 'rules-only'
    return json({
      status: 'ok',
      llm_model: active,
      llm_models: { active, available: providers.map((p) => p.name) },
      services: {
        api: 'ok',
        rules_engine: 'ok',
        ai: providers.some((p) => p.available) ? 'available' : 'cooling_down',
        providers,
      },
    })
  }
  if (path === 'auth/register' && request.method === 'POST') return register(request, env)
  if (path === 'auth/login' && request.method === 'POST') return login(request, env)
  if (path === 'auth/logout' && request.method === 'POST') return logout(request, env)
  if (path === 'auth/me' && request.method === 'GET') return me(request, env)
  if (path === 'auth/profile' && request.method === 'PATCH') return updateProfile(request, env)
  if (path === 'speech/transcribe' && request.method === 'POST') return transcribe(request, env)
  if (path === 'live/config' && request.method === 'GET') return liveConfig(env)
  if (path === 'live/token' && request.method === 'POST') return liveToken(request, env)
  if (path === 'assistant' && request.method === 'POST') return assistant(request, env)

  const user = await currentUser(env, request)
  const formsResponse = await handleFormsApi(request, env, path, user ?? guestUser())
  if (formsResponse) return formsResponse
  if (!user) return fail(401, 'Not authenticated')
  const handlers: ApiHandler[] = [handleFeaturesApi, handleRecoveryApi]
  for (const handler of handlers) {
    const response = await handler(request, env, path, user)
    if (response) return response
  }
  return fail(404, `Unknown API endpoint: ${path}`)
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    const response = await handleErrors(async () => {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204 })
      const path = url.pathname.slice('/api/'.length).replace(/\/$/, '')
      return routeApi(request, env, path)
    })
    return withCors(response, request, env)
  },
}
