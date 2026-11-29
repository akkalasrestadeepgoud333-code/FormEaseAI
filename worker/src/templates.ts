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

type LabelInput = string | Record<string, string>

function labels(value: LabelInput): Record<string, string> {
  if (typeof value === 'string') return { en: value, te: value, hi: value }
  return value
}

function text(id: string, label: LabelInput, hint?: LabelInput): FormField {
  return {
    id,
    labels: labels(label),
    ...(hint ? { hints: labels(hint) } : {}),
    type: 'text',
  }
}

function date(id: string, label: LabelInput): FormField {
  return { id, labels: labels(label), type: 'date' }
}

function tel(id: string, label: LabelInput): FormField {
  return { id, labels: labels(label), type: 'tel' }
}

function select(id: string, label: LabelInput, options: string[]): FormField {
  return { id, labels: labels(label), type: 'select', options }
}

function ready(id: string, label: LabelInput): FormField {
  return { id, labels: labels(label), type: 'true_false' }
}

const NAME = { en: 'Full name', te: 'పూర్తి పేరు', hi: 'पूरा नाम' }
const DOB = { en: 'Date of birth', te: 'జన్మ తేదీ', hi: 'जन्म तिथि' }
const MOBILE = { en: 'Mobile number', te: 'మొబైల్ నంబర్', hi: 'मोबाइल नंबर' }
const ADDRESS = { en: 'Full address', te: 'పూర్తి చిరునామా', hi: 'पूरा पता' }
const ID_PROOF = { en: 'Identity proof type', te: 'గుర్తింపు రుజువు రకం', hi: 'पहचान प्रमाण प्रकार' }
const ADDRESS_PROOF = { en: 'Address proof type', te: 'చిరునామా రుజువు రకం', hi: 'पता प्रमाण प्रकार' }
const DOB_PROOF = { en: 'Date-of-birth proof type', te: 'జన్మ తేదీ రుజువు రకం', hi: 'जन्म तिथि प्रमाण प्रकार' }
const PHOTO = { en: 'Passport-size photo ready', te: 'పాస్\u200cపోర్ట్ సైజు ఫోటో సిద్ధంగా ఉందా', hi: 'पासपोर्ट साइज़ फ़ोटो तैयार है' }
const PROOF_OPTIONS = ['Passport', 'Driving licence', 'Aadhaar', 'Voter ID', 'Utility bill', 'Bank passbook', 'Other']
const DOB_OPTIONS = ['Birth certificate', 'School certificate', 'Passport', 'Aadhaar', 'Other']

export const TEMPLATES: FormTemplate[] = [
  {
    key: 'learning-driving-licence',
    title: { en: 'Learning driving licence', te: 'లెర్నర్ డ్రైవింగ్ లైసెన్స్', hi: 'लर्नर ड्राइविंग लाइसेंस' },
    source_url: 'https://parivahan.gov.in/',
    fields: [
      text('full_name', NAME),
      date('date_of_birth', DOB),
      tel('mobile', MOBILE),
      text('address', ADDRESS),
      select('identity_proof_type', ID_PROOF, PROOF_OPTIONS),
      select('address_proof_type', ADDRESS_PROOF, PROOF_OPTIONS),
      select('age_proof_type', DOB_PROOF, DOB_OPTIONS),
      select('vehicle_class', { en: 'Vehicle class', te: 'వాహన తరగతి', hi: 'वाहन श्रेणी' }, ['Two wheeler', 'Light motor vehicle', 'Other']),
      text('state_or_rto', { en: 'State or RTO', te: 'రాష్ట్రం లేదా RTO', hi: 'राज्य या RTO' }),
      ready('photo_ready', PHOTO),
      ready('fee_receipt_ready', { en: 'Fee receipt ready', te: 'ఫీజు రసీదు సిద్ధంగా ఉందా', hi: 'शुल्क रसीद तैयार है' }),
    ],
  },
  {
    key: 'passport',
    title: { en: 'Passport', te: 'పాస్\u200cపోర్ట్', hi: 'पासपोर्ट' },
    source_url: 'https://www.passportindia.gov.in/',
    fields: [
      text('full_name', NAME),
      date('date_of_birth', DOB),
      tel('mobile', MOBILE),
      text('address', ADDRESS),
      select('application_type', { en: 'Application type', te: 'దరఖాస్తు రకం', hi: 'आवेदन प्रकार' }, ['Fresh', 'Reissue']),
      select('identity_proof_type', ID_PROOF, PROOF_OPTIONS),
      select('address_proof_type', ADDRESS_PROOF, PROOF_OPTIONS),
      select('dob_proof_type', DOB_PROOF, DOB_OPTIONS),
      text('passport_office', { en: 'Passport office or PSK', te: 'పాస్\u200cపోర్ట్ కార్యాలయం లేదా PSK', hi: 'पासपोर्ट कार्यालय या PSK' }),
      ready('photo_ready', PHOTO),
    ],
  },
  {
    key: 'aadhaar-card',
    title: { en: 'Aadhaar card', te: 'ఆధార్ కార్డ్', hi: 'आधार कार्ड' },
    source_url: 'https://uidai.gov.in/',
    fields: [
      text('full_name', NAME),
      date('date_of_birth', DOB),
      tel('mobile', MOBILE),
      text('address', ADDRESS),
      select('request_type', { en: 'Enrolment or update', te: 'నమోదు లేదా మార్పు', hi: 'नामांकन या अपडेट' }, ['Enrolment', 'Update']),
      select('identity_proof_type', ID_PROOF, PROOF_OPTIONS),
      select('address_proof_type', ADDRESS_PROOF, PROOF_OPTIONS),
      select('dob_proof_type', DOB_PROOF, DOB_OPTIONS),
      text('enrolment_or_update_request', { en: 'Enrolment or request number, if any', te: 'నమోదు లేదా అభ్యర్థన సంఖ్య, ఉంటే', hi: 'नामांकन या अनुरोध संख्या, यदि हो' }),
    ],
  },
  {
    key: 'scholarship',
    title: { en: 'Education scholarship', te: 'విద్యా స్కాలర్\u200cషిప్', hi: 'शिक्षा छात्रवृत्ति' },
    source_url: 'https://scholarships.gov.in/',
    fields: [
      text('full_name', NAME),
      date('date_of_birth', DOB),
      tel('mobile', MOBILE),
      text('address', ADDRESS),
      text('course', { en: 'Course or class', te: 'కోర్సు లేదా తరగతి', hi: 'कोर्स या कक्षा' }),
      text('institution', { en: 'Institution name', te: 'సంస్థ పేరు', hi: 'संस्थान का नाम' }),
      select('academic_year', { en: 'Academic year', te: 'విద్యా సంవత్సరం', hi: 'शैक्षणिक वर्ष' }, ['Current', 'Previous', 'Other']),
      text('marks_percentage', { en: 'Marks or percentage', te: 'మarks లేదా శాతం', hi: 'अंक या प्रतिशत' }),
      select('income_proof', { en: 'Income proof available', te: 'ఆదాయ రుజువు అందుబాటులో ఉందా', hi: 'आय प्रमाण उपलब्ध है' }, ['Yes', 'No', 'Not sure']),
      text('bank_account_number', { en: 'Bank account number', te: 'బ్యాంక్ ఖాతా సంఖ్య', hi: 'बैंक खाता संख्या' }),
      text('ifsc_code', { en: 'IFSC code', te: 'IFSC కోడ్', hi: 'IFSC कोड' }),
    ],
  },
  {
    key: 'bank-account',
    title: { en: 'Bank account', te: 'బ్యాంక్ ఖాతా', hi: 'बैंक खाता' },
    source_url: 'https://www.rbi.org.in/',
    fields: [
      text('full_name', NAME),
      date('date_of_birth', DOB),
      tel('mobile', MOBILE),
      text('address', ADDRESS),
      select('identity_proof_type', ID_PROOF, PROOF_OPTIONS),
      select('address_proof_type', ADDRESS_PROOF, PROOF_OPTIONS),
      text('pan_or_form60', { en: 'PAN or Form 60 reference', te: 'PAN లేదా ఫారం 60 సూచన', hi: 'PAN या फ़ॉर्म 60 संदर्भ' }),
      select('account_type', { en: 'Account type', te: 'ఖాతా రకం', hi: 'खाता प्रकार' }, ['Savings', 'Current', 'Small account']),
      text('initial_deposit', { en: 'Initial deposit, if required', te: 'ప్రారంభ డిపాజిట్, అవసరమైతే', hi: 'प्रारंभिक जमा, यदि आवश्यक' }),
      ready('photo_ready', PHOTO),
    ],
  },
  {
    key: 'pan-card',
    title: { en: 'PAN card', te: 'ప్యాన్ కార్డ్', hi: 'पैन कार्ड' },
    source_url: 'https://www.onlineservices.nsdl.com/paam/endUserRegisterContact.html',
    fields: [
      text('full_name', NAME),
      date('date_of_birth', DOB),
      tel('mobile', MOBILE),
      text('address', ADDRESS),
      text('father_name', { en: "Father's name", te: 'తండ్రి పేరు', hi: 'पिता का नाम' }),
      select('identity_proof_type', ID_PROOF, PROOF_OPTIONS),
      select('address_proof_type', ADDRESS_PROOF, PROOF_OPTIONS),
      select('dob_proof_type', DOB_PROOF, DOB_OPTIONS),
      ready('photo_ready', PHOTO),
    ],
  },
  {
    key: 'gst-registration',
    title: { en: 'GST registration', te: 'జీఎస\u200cటీ రిజిస్ట్రేషన్', hi: 'जीएसटी पंजीकरण' },
    source_url: 'https://www.gst.gov.in/',
    fields: [
      text('business_name', { en: 'Business name', te: 'వ్యాపార పేరు', hi: 'व्यापार का नाम' }),
      text('proprietor_name', { en: 'Proprietor or authorised signatory name', te: 'యజమాని లేదా అధికార సంతకం చేసేవారి పేరు', hi: 'मालिक या अधिकृत हस्ताक्षरकर्ता का नाम' }),
      tel('mobile', MOBILE),
      text('address', ADDRESS),
      text('pan', { en: 'PAN of business or proprietor', te: 'వ్యాపార లేదా యజమాని PAN', hi: 'व्यापार या मालिक का PAN' }),
      select('business_constitution', { en: 'Constitution of business', te: 'వ్యాపార స్వరూపం', hi: 'व्यापार की संरचना' }, ['Proprietorship', 'Partnership', 'Company', 'Trust', 'Other']),
      select('principal_place_proof', { en: 'Principal place proof', te: 'ప్రధాన వ్యాపార స్థల రుజువు', hi: 'मुख्य व्यापार स्थान प्रमाण' }, PROOF_OPTIONS),
      text('bank_account_number', { en: 'Bank account number', te: 'బ్యాంక్ ఖాతా సంఖ్య', hi: 'बैंक खाता संख्या' }),
      text('ifsc_code', { en: 'IFSC code', te: 'IFSC కోడ్', hi: 'IFSC कोड' }),
    ],
  },
]

const ALIASES: Record<string, string> = {
  'learner-licence': 'learning-driving-licence',
  'learning-licence': 'learning-driving-licence',
  'driving-licence': 'learning-driving-licence',
  'aadhaar-update': 'aadhaar-card',
  aadhaar: 'aadhaar-card',
  'bank': 'bank-account',
  'savings-account': 'bank-account',
  'scholarship-otr': 'scholarship',
  gst: 'gst-registration',
  pan: 'pan-card',
  'pan application': 'pan-card',
  'pan card application': 'pan-card',
  'permanent account number': 'pan-card',
}

const generic: FormTemplate = {
  key: 'generic',
  title: { en: 'Application details', te: 'దరఖాస్తు వివరాలు', hi: 'आवेदन विवरण' },
  source_url: '',
  is_generic: true,
  fields: [
    text('full_name', NAME),
    date('date_of_birth', DOB),
    tel('mobile', MOBILE),
    text('address', ADDRESS),
  ],
}

export function findTemplate(key?: string | null): FormTemplate {
  const resolved = key ? ALIASES[key] ?? key : ''
  return TEMPLATES.find((template) => template.key === resolved) ?? generic
}

export function isKnownTemplate(key?: string | null): boolean {
  if (!key) return false
  const resolved = ALIASES[key] ?? key
  return TEMPLATES.some((template) => template.key === resolved)
}
