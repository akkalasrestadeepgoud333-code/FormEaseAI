import type { Env, UserRecord } from './types'
import { fail, handleErrors, json, readJson, sessionCookie } from './http'
import { createSession, currentUser, guestUser, hashPassword, publicUser, sessionHeader, verifyPassword } from './auth'
import { chatJson, transcribeAudio } from './ai'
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

function retrieveSources(message: string): OfficialDocument[] {
  const lowered = message.toLowerCase()
  const queryTokens = new Set(tokens(message))
  const meaningful = [...queryTokens].filter((token) => !STOPWORDS.has(token))
  const hasDomainToken = meaningful.some((token) => DOMAIN_TOKENS.has(token))
  const hasDirectKeyword = OFFICIAL_SOURCES.some((source) =>
    source.keywords.some((keyword) => lowered.includes(keyword.toLowerCase())),
  )
  if (!hasDomainToken && !hasDirectKeyword) return []
  const scored = OFFICIAL_SOURCES.map((source) => {
    const keywordHits = source.keywords.filter((keyword) => lowered.includes(keyword.toLowerCase())).length
    const keywordTokens = new Set(source.keywords.flatMap(tokens))
    const sourceTokens = new Set(tokens(source.excerpt))
    let overlap = 0
    let domainHits = 0
    let strongOverlap = 0
    let textOverlap = 0
    for (const token of meaningful) {
      if (keywordTokens.has(token)) overlap += 1
      if (DOMAIN_TOKENS.has(token) && keywordTokens.has(token)) domainHits += 1
      if (token.length > 2 && keywordTokens.has(token)) strongOverlap += 1
      if (sourceTokens.has(token)) textOverlap += 1
    }
    return { source, keywordHits, domainHits, strongOverlap, score: keywordHits * 3 + overlap + textOverlap * 0.5 }
  })
    .filter((item) => item.score > 0 && (item.keywordHits > 0 || item.domainHits > 0 || item.strongOverlap >= 2))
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
  const identity = /who are you|what are you|మీరు ఎవరు|మీరు ఏమిటి|आप कौन हैं|आप क्या हैं/.test(value)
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
            ? 'నేను FormEase AI, ఫారమ్ దరఖాస్తుల్లో మీకు సహాయం చేసే సహాయకుడిని.'
            : language === 'Hindi'
              ? 'मैं FormEase AI हूँ, फ़ॉर्म आवेदनों में मदद करने वाला सहायक.'
              : 'I am FormEase AI, a guide for application forms.'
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
  const facts: Array<{ test: RegExp; english: string; telugu: string; hindi: string }> = [
    {
      test: /(?:who is|who's) (?:the )?(?:prime minister of india|pm of india)|(?:india|indian) (?:prime minister|pm)/,
      english: 'The Prime Minister of India is Narendra Modi.',
      telugu: 'భారత ప్రధాన మంత్రి నరేంద్ర మోదీ.',
      hindi: 'भारत के प्रधानमंत्री नरेंद्र मोदी हैं।',
    },
    {
      test: /(?:who is|who's) (?:the )?(?:current )?(?:chief minister of telangana|telangana cm|cm of telangana)|(?:current )?(?:telangana cm|cm of telangana|chief minister of telangana)/,
      english: 'The Chief Minister of Telangana is Revanth Reddy.',
      telugu: 'తెలంగాణ ముఖ్యమంత్రి రేవంత్ రెడ్డి.',
      hindi: 'तेलंगाना के मुख्यमंत्री रेवंत रेड्डी हैं।',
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
  if (/\b(worried|nervous|anxious|scared|afraid|mistake)\b|భయ|ఆందోళ|చింత|घबरा|डर|चिंता/.test(value)) return { emotion: 'worried', tone: 'gentle', pace: 0.85 }
  if (/\b(frustrated|angry|annoyed|useless|again and again)\b|ఇబ్బంది|చిరక|निराश|गुस्सा|परेशान/.test(value)) return { emotion: 'frustrated', tone: 'calm', pace: 0.88 }
  if (/\b(sad|stuck|hopeless)\b|దుఃఖ|निराश|उदास/.test(value)) return { emotion: 'sad', tone: 'gentle', pace: 0.85 }
  if (/\b(urgent|quickly|asap|today|deadline|last date)\b|తొందర|గడువు|जल्दी|आज|अंतिम तिथि/.test(value)) return { emotion: 'urgent', tone: 'direct', pace: 1.1 }
  if (/\b(confused|don't understand|do not understand|not clear|explain)\b|అర్థం కావ|స్పష్టంగా|समझ नहीं|स्पष्ट/.test(value)) return { emotion: 'confused', tone: 'encouraging', pace: 0.9 }
  if (/\b(thanks|thank you|great|happy|good)\b|ధన్యవాదాలు|संतोष|धन्यवाद/.test(value)) return { emotion: 'happy', tone: 'warm', pace: 1 }
  return { emotion: 'neutral', tone: 'warm', pace: 1 }
}

function deterministicAssistantReply(
  message: string,
  language: Language,
  sources: OfficialDocument[],
  facts: Array<{ key: string; value: string }>,
  history: unknown[],
): AssistantReply {
  const say = (english: string, telugu: string, hindi: string) =>
    language === 'Telugu' ? telugu : language === 'Hindi' ? hindi : english
  const clip = (entry: string, max = 90) => (entry.length > max ? `${entry.slice(0, max).trim()}…` : entry)
  const feeling = detectEmotion(message, history)
  const lastUser = [...history].reverse().find((item) => {
    if (!item || typeof item !== 'object') return false
    const record = item as { role?: unknown; text?: unknown }
    return record.role === 'user' && typeof record.text === 'string' && Boolean(record.text.trim())
  }) as { text: string } | undefined
  const followUp = /^(tell me more|continue|go on|what next|next|ok|okay|and)$/.test(message.trim().toLowerCase())
  const empathy =
    feeling.emotion === 'worried'
      ? say('Do not worry, ', 'చింతించకండి, ', 'चिंता मत कीजिए, ')
      : feeling.emotion === 'frustrated'
        ? say('Sorry about that. ', 'క్షమించండి. ', 'माफ़ कीजिए। ')
        : feeling.emotion === 'urgent'
          ? say('Here is the quickest safe step. ', 'ఇదే వేగవంతమైన సురక్షితమైన చర్య. ', 'यह सबसे तेज़ सुरक्षित कदम है। ')
          : feeling.emotion === 'confused'
            ? say('I will keep this simple. ', 'నేను దీన్ని సులభంగా చెబుతాను. ', 'मैं इसे आसान बनाकर बताऊँगा। ')
            : feeling.emotion === 'sad'
              ? say('I am sorry this is difficult. ', 'ఇది కష్టమని నాకు తెలుసు. ', 'मुझे पता है यह मुश्किल है। ')
              : ''
  const context = followUp && lastUser
    ? say(`Continuing from "${clip(lastUser.text)}", `, `మీ మునుపటి ప్రశ్న "${clip(lastUser.text)}" కొనసాగిస్తూ, `, `"${clip(lastUser.text)}" को जारी रखते हुए, `)
    : ''
  const knownContext = facts.length
    ? say(`I will also remember the details you shared: ${clip(facts.slice(0, 3).map(({ value }) => value).join(', '))}. `, `మీరు పంచుకున్న వివరాలను నేను గుర్తుంచుకుంటాను: ${clip(facts.slice(0, 3).map(({ value }) => value).join(', '))}. `, `मैं आपकी साझा की हुई जानकारी याद रखूँगा: ${clip(facts.slice(0, 3).map(({ value }) => value).join(', '))}. `)
    : ''
  const intro = sources.length
    ? `${empathy}${context}${knownContext}${say('Here is the official guidance I found.', 'నేను కనుక్కున్న అధికారిక మార్గదర్శకత ఇదే.', 'यह मुझे मिली आधिकारिक मार्गदर्शिका है।')}`
    : `${empathy}${context}${knownContext}${say('I can guide you step by step, but I will not guess a government rule without a current official source.', 'నేను ఒక్కొక్కటిగా మార్గనిర్దేశం చేయగలను, కానీ అధికారిక మూలం లేకుండా ప్రభుత్వ నియమాన్ని ఊహించను.', 'मैं चरण दर चरण मदद कर सकता हूँ, लेकिन मौजूदा आधिकारिक स्रोत के बिना सरकारी नियम का अनुमान नहीं लगाऊँगा।')}`
  const sections: AssistantSection[] = sources.length
    ? [{ title: say('Official guidance', 'అధికారిక మార్గదర్శకత', 'आधिकारिक मार्गदर्शिका'), items: sources.slice(0, 3).map((source) => source.excerpt) }]
    : [
        {
          title: say('Before you start', 'మొదలుపెట్టే ముందు', 'शुरू करने से पहले'),
          items: [
            say('Find the correct official portal for this application.', 'ఈ దరఖాస్తుకు సరైన అధికారిక పోర్టల్\u200cను కనుక్కోండి.', 'इस आवेदन के लिए सही आधिकारिक पोर्टल खोजें।'),
            say('Keep identity, address, date-of-birth and contact proofs ready.', 'గుర్తింపు, చిరునామా, జన్మ తేదీ, సంప్రదింపు రుజువులు సిద్ధంగా ఉంచండి.', 'पहचान, पता, जन्म तिथि और संपर्क प्रमाण तैयार रखें।'),
          ],
        },
        {
          title: say('While filling', 'భర్తుకున్నప్పుడు', 'भरते समय'),
          items: [
            say('Enter names and document numbers exactly as printed.', 'పేర్లు, పత్ర సంఖ్యలను ముద్రించిన విధంగానే నమోదు చేయండి.', 'नाम और दस्तावेज़ नंबर वैसे ही दर्ज करें जैसे छपे हैं।'),
            say('Review every answer before you submit.', 'సమర్పించే ముందు ప్రతి సమాధానాన్ని పరిశీలించండి.', 'जमा करने से पहले हर उत्तर की समीक्षा करें।'),
          ],
        },
        {
          title: say('Stay safe', 'సురక్షితంగా ఉండండి', 'सुरक्षित रहें'),
          items: [
            say('Never share OTPs, passwords or card PINs with the assistant.', 'OTP, పాస్\u200cవర్డ్ లేదా కార్డ్ PIN\u200cను సహాయకుడికి చెప్పకండి.', 'OTP, पासवर्ड या कार्ड PIN सहायक को न बताएँ।'),
            say('Check current fees and deadlines on the official page.', 'ప్రస్తుత రుసుములు, గడువులను అధికారిక పేజీలో తనిఖీ చేయండి.', 'वर्तमान शुल्क और अंतिम तिथि आधिकारिक पेज पर देखें।'),
          ],
        },
      ]
  return {
    intro,
    sections,
    note: say('Verify the current requirement on the official page before submitting.', 'సమర్పించే ముందు అధికారిక పేజీలో ప్రస్తుత అవసరాలను ధృవీకరించండి.', 'जमा करने से पहले आधिकारिक पेज पर मौजूदा आवश्यकताएँ जाँचें।'),
    suggested: sources.length
      ? sources.map((source) => `Check the official ${source.title} page`)
      : [say('What documents do I need?', 'నాకు ఏ పత్రాలు కావాలి?', 'मुझे कौन से दस्तावेज़ चाहिए?'), say('How do I review my answers?', 'నా సమాధానాలను ఎలా పరిశీలించాలి?', 'मेरे उत्तरों की समीक्षा कैसे करूँ?')],
    engine: 'deterministic-fallback',
    sourceCount: sources.length,
    sources: sources.map(({ title, url, last_checked, excerpt }) => ({ title, url, last_checked, excerpt })),
    refusal_receipt: null,
    language,
    model: 'deterministic-fallback',
    ...feeling,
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
  const quickReply = shortSocialReply(message, language) ?? contextReply(message, language, factPairs, history) ?? currentFactReply(message, language)
  if (quickReply) return json(quickReply)
  const sources = retrieveSources(message)
  let draft: AssistantDraft | null = null
  try {
    draft = await chatJson<AssistantDraft>(
      env,
      ASSISTANT_SYSTEM,
      JSON.stringify({
        message,
        language,
        requested_model: text(body.model) || null,
        history,
        saved_facts: facts,
        official_sources: sources.map((source, index) => ({
          number: index + 1,
          title: source.title,
          url: source.url,
          last_checked: source.last_checked,
          excerpt: source.excerpt,
        })),
      }),
    )
  } catch {
    return json(deterministicAssistantReply(message, language, sources, factPairs, history))
  }
  const output = draft && typeof draft === 'object' ? draft : {}
  if (!text(output.intro) && sectionList(output.sections, sources).length === 0) {
    return json(deterministicAssistantReply(message, language, sources, factPairs, history))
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
    model: 'llama-3.3-70b-fast',
    emotion,
    tone,
    pace,
  }
  return json(reply)
}

async function routeApi(request: Request, env: Env, path: string): Promise<Response> {
  if (path === 'health' && request.method === 'GET') {
    return json({
      status: 'ok',
      llm_model: 'deterministic-fallback',
      llm_models: {
        active: 'deterministic-fallback',
        available: ['llama-3.3-70b-fast', 'deterministic-fallback'],
      },
      services: {
        api: 'ok',
        deterministic: 'ok',
        workers_ai: 'configured',
      },
    })
  }
  if (path === 'auth/register' && request.method === 'POST') return register(request, env)
  if (path === 'auth/login' && request.method === 'POST') return login(request, env)
  if (path === 'auth/logout' && request.method === 'POST') return logout(request, env)
  if (path === 'auth/me' && request.method === 'GET') return me(request, env)
  if (path === 'auth/profile' && request.method === 'PATCH') return updateProfile(request, env)
  if (path === 'speech/transcribe' && request.method === 'POST') return transcribe(request, env)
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
