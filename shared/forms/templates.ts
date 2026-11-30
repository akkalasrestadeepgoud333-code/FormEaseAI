// Form templates. Field ids for the older forms are unchanged so saved data keeps working.
// The Aadhaar template follows UIDAI "Form 1: Aadhaar Enrolment and Update (Resident Indian / NRI, 18 years and above)".

import { L } from './i18n'
import type { FieldCondition, FieldOption, FormField, FormTemplate, Localized } from './types'

const opt = (value: string, labels: Localized, synonyms: string[] = []): FieldOption => ({ value, labels, synonyms })

// ---------------------------------------------------------------------------
// Reusable fields
// ---------------------------------------------------------------------------

function fullName(extra: Partial<FormField> = {}): FormField {
  return {
    id: 'full_name',
    kind: 'name',
    labels: L('Full name', 'పూర్తి పేరు', 'पूरा नाम'),
    questions: L(
      'What is your full name, exactly as written on your ID card?',
      'మీ గుర్తింపు కార్డులో ఉన్నట్లుగా మీ పూర్తి పేరు ఏమిటి?',
      'आपकी पहचान पत्र पर जैसा लिखा है, आपका पूरा नाम क्या है?',
    ),
    why: L(
      'Your name must match your documents exactly, otherwise the application can be rejected. Do not add Mr, Mrs, Dr or nicknames.',
      'మీ పేరు మీ పత్రాలతో సరిగ్గా సరిపోవాలి, లేకపోతే దరఖాస్తు తిరస్కరించబడవచ్చు. శ్రీ, శ్రీమతి, డా. లేదా ముద్దు పేర్లు చేర్చవద్దు.',
      'आपका नाम दस्तावेज़ों से बिल्कुल मेल खाना चाहिए, वरना आवेदन रद्द हो सकता है। श्री, श्रीमती, डॉ या उपनाम न जोड़ें।',
    ),
    example: L('RAVI KUMAR REDDY', 'RAVI KUMAR REDDY', 'RAVI KUMAR SHARMA'),
    confirm: true,
    maxLength: 99,
    ...extra,
  }
}

function dateOfBirth(extra: Partial<FormField> = {}): FormField {
  return {
    id: 'date_of_birth',
    kind: 'date_past',
    labels: L('Date of birth', 'పుట్టిన తేదీ', 'जन्म तिथि'),
    questions: L('What is your date of birth? Say day, month and year.', 'మీ పుట్టిన తేదీ ఏమిటి? రోజు, నెల, సంవత్సరం చెప్పండి.', 'आपकी जन्म तिथि क्या है? दिन, महीना और साल बताइए।'),
    why: L('Your date of birth proves your age and must match your documents.', 'మీ వయస్సును నిర్ధారించడానికి పుట్టిన తేదీ కావాలి; ఇది మీ పత్రాలతో సరిపోవాలి.', 'जन्म तिथि से आपकी उम्र तय होती है, और यह आपके दस्तावेज़ों से मेल खानी चाहिए।'),
    example: L('15 August 1995', '15 ఆగస్టు 1995', '15 अगस्त 1995'),
    confirm: true,
    ...extra,
  }
}

function mobile(extra: Partial<FormField> = {}): FormField {
  return {
    id: 'mobile',
    kind: 'mobile_in',
    labels: L('Mobile number', 'మొబైల్ నంబర్', 'मोबाइल नंबर'),
    questions: L('What is your 10-digit mobile number?', 'మీ 10 అంకెల మొబైల్ నంబర్ ఏమిటి?', 'आपका 10 अंकों का मोबाइल नंबर क्या है?'),
    why: L('OTPs and status messages are sent to this number. Use a number you can access.', 'OTPలు, స్టేటస్ సందేశాలు ఈ నంబర్‌కు వస్తాయి. మీ దగ్గర ఉన్న నంబర్ ఇవ్వండి.', 'OTP और स्थिति के संदेश इसी नंबर पर आते हैं। ऐसा नंबर दें जो आपके पास हो।'),
    example: L('98480 12345', '98480 12345', '98480 12345'),
    confirm: true,
    ...extra,
  }
}

function email(extra: Partial<FormField> = {}): FormField {
  return {
    id: 'email',
    kind: 'email',
    labels: L('Email address', 'ఈమెయిల్ చిరునామా', 'ईमेल पता'),
    questions: L('What is your email address? You can skip this if you do not have one.', 'మీ ఈమెయిల్ చిరునామా ఏమిటి? లేకపోతే వదిలేయవచ్చు.', 'आपका ईमेल पता क्या है? न हो तो छोड़ सकते हैं।'),
    why: L('Some updates and the e-copy can be sent by email. It is optional.', 'కొన్ని అప్‌డేట్లు ఈమెయిల్‌కు వస్తాయి. ఇది ఐచ్ఛికం.', 'कुछ जानकारी ईमेल पर भेजी जा सकती है। यह वैकल्पिक है।'),
    example: L('ravi.kumar@gmail.com', 'ravi.kumar@gmail.com', 'ravi.kumar@gmail.com'),
    optional: true,
    confirm: true,
    ...extra,
  }
}

function address(extra: Partial<FormField> = {}): FormField {
  return {
    id: 'address',
    kind: 'text',
    labels: L('Full address', 'పూర్తి చిరునామా', 'पूरा पता'),
    questions: L('What is your full address with house number, area, city and PIN code?', 'ఇంటి నంబర్, ప్రాంతం, ఊరు, పిన్ కోడ్‌తో మీ పూర్తి చిరునామా ఏమిటి?', 'मकान नंबर, इलाका, शहर और पिन कोड सहित आपका पूरा पता क्या है?'),
    why: L('Your address must match your address proof document.', 'మీ చిరునామా మీ చిరునామా రుజువు పత్రంతో సరిపోవాలి.', 'आपका पता आपके पते के प्रमाण दस्तावेज़ से मेल खाना चाहिए।'),
    example: L('H.No 4-12, Gandhi Nagar, Warangal 506002', 'H.No 4-12, Gandhi Nagar, Warangal 506002', 'Makan 12, Gandhi Nagar, Jaipur 302001'),
    maxLength: 200,
    ...extra,
  }
}

function yesReady(id: string, labels: Localized, why?: Localized): FormField {
  return { id, kind: 'yesno', labels, ...(why ? { why } : {}) }
}

const ID_DOCS: FieldOption[] = [
  opt('Passport', L('Passport', 'పాస్‌పోర్ట్', 'पासपोर्ट')),
  opt('Driving licence', L('Driving licence', 'డ్రైవింగ్ లైసెన్స్', 'ड्राइविंग लाइसेंस'), ['driving license', 'dl', 'licence', 'license']),
  opt('Aadhaar', L('Aadhaar', 'ఆధార్', 'आधार'), ['aadhar', 'adhar']),
  opt('Voter ID', L('Voter ID', 'ఓటర్ ఐడీ', 'वोटर आईडी'), ['voter card', 'epic', 'election card', 'ఓటర్ కార్డు', 'मतदाता']),
  opt('PAN card', L('PAN card', 'పాన్ కార్డ్', 'पैन कार्ड'), ['pan']),
  opt('Utility bill', L('Electricity / water bill', 'కరెంట్ / నీటి బిల్లు', 'बिजली / पानी का बिल'), ['electricity bill', 'water bill', 'current bill', 'కరెంట్ బిల్', 'बिजली']),
  opt('Bank passbook', L('Bank passbook', 'బ్యాంక్ పాస్‌బుక్', 'बैंक पासबुक'), ['passbook', 'bank statement']),
  opt('Other', L('Other', 'ఇతరం', 'अन्य'), ['something else']),
]
const DOB_DOCS: FieldOption[] = [
  opt('Birth certificate', L('Birth certificate', 'జనన ధృవీకరణ పత్రం', 'जन्म प्रमाण पत्र'), ['birth', 'జనన', 'जन्म']),
  opt('School certificate', L('School / 10th certificate', 'స్కూల్ / 10వ తరగతి సర్టిఫికెట్', 'स्कूल / 10वीं का प्रमाण पत्र'), ['ssc', '10th', 'marks memo', 'tenth', 'మార్క్స్ మెమో', 'दसवीं']),
  opt('Passport', L('Passport', 'పాస్‌పోర్ట్', 'पासपोर्ट')),
  opt('Aadhaar', L('Aadhaar', 'ఆధార్', 'आधार'), ['aadhar']),
  opt('Other', L('Other', 'ఇతరం', 'अन्य')),
]

const proofField = (id: string, labels: Localized, options: FieldOption[], why: Localized): FormField => ({
  id,
  kind: 'choice',
  labels,
  questions: L(`Which document will you show as ${labels.en}?`, `${labels.te} కోసం ఏ పత్రం చూపిస్తారు?`, `${labels.hi} के लिए कौन सा दस्तावेज़ दिखाएँगे?`),
  options,
  why,
})

// ---------------------------------------------------------------------------
// Aadhaar — UIDAI Form 1
// ---------------------------------------------------------------------------

const ENROL: FieldCondition = { field: 'purpose', equals: 'Enrolment' }
const UPD = (item: string): FieldCondition => ({ field: 'update_items', includes: item })
const NOT_HOF: FieldCondition = { field: 'basis', notEquals: 'Head of Family' }

const POI_DOCS: FieldOption[] = [
  opt('Passport', L('Passport', 'పాస్‌పోర్ట్', 'पासपोर्ट')),
  opt('PAN card', L('PAN card', 'పాన్ కార్డ్', 'पैन कार्ड'), ['pan']),
  opt('Voter ID', L('Voter ID', 'ఓటర్ ఐడీ', 'वोटर आईडी'), ['voter card', 'epic', 'election card', 'ఓటర్ కార్డు', 'मतदाता']),
  opt('Driving licence', L('Driving licence', 'డ్రైవింగ్ లైసెన్స్', 'ड्राइविंग लाइसेंस'), ['driving license', 'dl', 'licence', 'license']),
  opt('Ration card', L('Ration card (with photo)', 'రేషన్ కార్డు (ఫోటోతో)', 'राशन कार्ड (फ़ोटो सहित)'), ['ration', 'రేషన్', 'राशन']),
  opt('Government photo ID', L('Government / PSU photo ID', 'ప్రభుత్వ ఫోటో ఐడీ', 'सरकारी फ़ोटो पहचान पत्र'), ['government id', 'office id', 'employee id']),
  opt('School certificate with photo', L('School certificate with photo', 'ఫోటోతో స్కూల్ సర్టిఫికెట్', 'फ़ोटो वाला स्कूल प्रमाण पत्र'), ['school', 'ssc', 'marks memo', 'tc']),
  opt('Bank passbook with photo', L('Bank passbook with photo', 'ఫోటోతో బ్యాంక్ పాస్‌బుక్', 'फ़ोटो वाली बैंक पासबुक'), ['passbook', 'bank']),
  opt('Other', L('Other document', 'ఇతర పత్రం', 'अन्य दस्तावेज़')),
]
const POA_DOCS: FieldOption[] = [
  opt('Passport', L('Passport', 'పాస్‌పోర్ట్', 'पासपोर्ट')),
  opt('Voter ID', L('Voter ID', 'ఓటర్ ఐడీ', 'वोटर आईडी'), ['voter card', 'epic', 'election card', 'ఓటర్ కార్డు', 'मतदाता']),
  opt('Driving licence', L('Driving licence', 'డ్రైవింగ్ లైసెన్స్', 'ड्राइविंग लाइसेंस'), ['driving license', 'dl', 'licence', 'license']),
  opt('Ration card', L('Ration card', 'రేషన్ కార్డు', 'राशन कार्ड'), ['ration', 'రేషన్', 'राशन']),
  opt('Bank passbook or statement', L('Bank passbook / statement', 'బ్యాంక్ పాస్‌బుక్ / స్టేట్‌మెంట్', 'बैंक पासबुक / स्टेटमेंट'), ['passbook', 'bank']),
  opt('Electricity bill', L('Electricity bill (last 3 months)', 'కరెంట్ బిల్లు (గత 3 నెలలు)', 'बिजली का बिल (पिछले 3 महीने)'), ['current bill', 'power bill', 'కరెంట్', 'बिजली']),
  opt('Water bill', L('Water bill (last 3 months)', 'నీటి బిల్లు (గత 3 నెలలు)', 'पानी का बिल (पिछले 3 महीने)'), ['నీటి', 'पानी']),
  opt('Gas connection bill', L('Gas connection bill', 'గ్యాస్ కనెక్షన్ బిల్లు', 'गैस कनेक्शन बिल'), ['gas', 'lpg', 'గ్యాస్', 'गैस']),
  opt('Rent agreement', L('Registered rent agreement', 'రిజిస్టర్డ్ అద్దె ఒప్పందం', 'पंजीकृत किराया अनुबंध'), ['rent', 'lease', 'అద్దె', 'किराया']),
  opt('Property tax receipt', L('Property tax receipt', 'ఆస్తి పన్ను రసీదు', 'संपत्ति कर रसीद'), ['house tax', 'property tax', 'ఇంటి పన్ను', 'हाउस टैक्स']),
  opt('Other', L('Other document', 'ఇతర పత్రం', 'अन्य दस्तावेज़')),
]

const AADHAAR: FormTemplate = {
  key: 'aadhaar-card',
  title: L('Aadhaar enrolment / update', 'ఆధార్ నమోదు / అప్‌డేట్', 'आधार नामांकन / अपडेट'),
  summary: L(
    'UIDAI Form 1 for residents aged 18 and above — new Aadhaar or changes to an existing one.',
    '18 ఏళ్లు పైబడిన వారికి UIDAI ఫారమ్ 1 — కొత్త ఆధార్ లేదా ఉన్న ఆధార్‌లో మార్పులు.',
    '18 वर्ष और उससे अधिक उम्र के लिए UIDAI फ़ॉर्म 1 — नया आधार या मौजूदा आधार में बदलाव।',
  ),
  source_url: 'https://uidai.gov.in/en/my-aadhaar/downloads/enrolment-and-update-forms.html',
  official_form_name: 'UIDAI Form 1 — Aadhaar Enrolment and Update (Resident Indian / NRI, 18 years and above)',
  sections: [
    { id: 'purpose', labels: L('1–2. Purpose and status', '1–2. ఉద్దేశ్యం, స్థితి', '1–2. उद्देश्य और स्थिति') },
    { id: 'demographic', labels: L('3. Your details', '3. మీ వివరాలు', '3. आपकी जानकारी') },
    { id: 'basis', labels: L('4. How you will prove it', '4. ఎలా నిరూపిస్తారు', '4. आप कैसे साबित करेंगे') },
    { id: 'address', labels: L('5(a). Address', '5(a). చిరునామా', '5(a). पता') },
    { id: 'documents', labels: L('5(b). Documents', '5(b). పత్రాలు', '5(b). दस्तावेज़') },
    { id: 'hof', labels: L('6. Head of Family', '6. కుటుంబ పెద్ద', '6. परिवार का मुखिया') },
    { id: 'update', labels: L('7. Update details', '7. అప్‌డేట్ వివరాలు', '7. अपडेट विवरण') },
    { id: 'declaration', labels: L('Declaration', 'ప్రకటన', 'घोषणा') },
  ],
  fields: [
    {
      id: 'purpose',
      section: 'purpose',
      kind: 'choice',
      labels: L('Purpose', 'ఉద్దేశ్యం', 'उद्देश्य'),
      questions: L(
        'Do you want a new Aadhaar, or do you want to change something in your existing Aadhaar?',
        'మీకు కొత్త ఆధార్ కావాలా, లేక ఉన్న ఆధార్‌లో ఏదైనా మార్చాలా?',
        'क्या आपको नया आधार चाहिए, या मौजूदा आधार में कुछ बदलना है?',
      ),
      why: L('The form is filled differently for a new Aadhaar and for an update.', 'కొత్త ఆధార్‌కు, అప్‌డేట్‌కు ఫారమ్ వేరుగా నింపుతారు.', 'नए आधार और अपडेट के लिए फ़ॉर्म अलग तरह से भरा जाता है।'),
      options: [
        opt('Enrolment', L('New Aadhaar (enrolment)', 'కొత్త ఆధార్ (నమోదు)', 'नया आधार (नामांकन)'), ['new', 'fresh', 'first time', 'enroll', 'enrol', 'naya', 'kotha', 'కొత్త', 'నమోదు', 'नया', 'नामांकन', 'पहली बार']),
        opt('Update', L('Update existing Aadhaar', 'ఉన్న ఆధార్ అప్‌డేట్', 'मौजूदा आधार अपडेट'), ['update', 'change', 'correction', 'correct', 'modify', 'edit', 'sudhar', 'అప్‌డేట్', 'మార్పు', 'మార్చాలి', 'సవరణ', 'अपडेट', 'बदलाव', 'सुधार', 'बदलना']),
      ],
    },
    {
      id: 'aadhaar_number',
      section: 'update',
      kind: 'aadhaar',
      when: { field: 'purpose', equals: 'Update' },
      labels: L('Aadhaar number', 'ఆధార్ నంబర్', 'आधार नंबर'),
      questions: L('Please tell me your 12-digit Aadhaar number, slowly.', 'దయచేసి మీ 12 అంకెల ఆధార్ నంబర్ నెమ్మదిగా చెప్పండి.', 'कृपया अपना 12 अंकों का आधार नंबर धीरे-धीरे बताइए।'),
      why: L('For an update, UIDAI needs to know which Aadhaar to change. It stays only on your device and in your PDF.', 'అప్‌డేట్‌కు ఏ ఆధార్ మార్చాలో UIDAIకి తెలియాలి. ఇది మీ పరికరంలో, మీ PDFలో మాత్రమే ఉంటుంది.', 'अपडेट के लिए UIDAI को पता होना चाहिए कि कौन सा आधार बदलना है। यह सिर्फ़ आपके डिवाइस और PDF में रहता है।'),
      example: L('2345 6789 0123', '2345 6789 0123', '2345 6789 0123'),
      confirm: true,
    },
    {
      id: 'update_items',
      section: 'update',
      kind: 'multi',
      when: { field: 'purpose', equals: 'Update' },
      labels: L('What to update', 'ఏమి అప్‌డేట్ చేయాలి', 'क्या अपडेट करना है'),
      questions: L(
        'What do you want to change? You can say more than one — name, date of birth, gender, address, mobile, email, photo and fingerprints, or documents.',
        'ఏమి మార్చాలి? ఒకటి కంటే ఎక్కువ చెప్పవచ్చు — పేరు, పుట్టిన తేదీ, లింగం, చిరునామా, మొబైల్, ఈమెయిల్, ఫోటో-వేలిముద్రలు, లేదా పత్రాలు.',
        'आप क्या बदलना चाहते हैं? एक से ज़्यादा बता सकते हैं — नाम, जन्म तिथि, लिंग, पता, मोबाइल, ईमेल, फ़ोटो-उंगलियों के निशान, या दस्तावेज़।',
      ),
      options: [
        opt('Name', L('Name', 'పేరు', 'नाम'), ['name', 'spelling']),
        opt('Date of Birth', L('Date of birth', 'పుట్టిన తేదీ', 'जन्म तिथि'), ['dob', 'birth date', 'age', 'పుట్టిన రోజు', 'జన్మ', 'जन्म', 'उम्र']),
        opt('Gender', L('Gender', 'లింగం', 'लिंग'), ['sex', 'లింగ']),
        opt('Address', L('Address', 'చిరునామా', 'पता'), ['house', 'shifted', 'అడ్రస్', 'అడ్రెస్', 'एड्रेस']),
        opt('Mobile', L('Mobile number', 'మొబైల్ నంబర్', 'मोबाइल नंबर'), ['phone', 'mobile', 'number', 'ఫోన్', 'मोबाइल', 'फ़ोन', 'फोन']),
        opt('Email', L('Email', 'ఈమెయిల్', 'ईमेल'), ['mail', 'e-mail']),
        opt('Biometric', L('Photo, fingerprints, iris', 'ఫోటో, వేలిముద్రలు, కనుపాప', 'फ़ोटो, उंगलियों के निशान, आँख'), ['biometric', 'photo', 'fingerprint', 'iris', 'ఫోటో', 'వేలిముద్ర', 'बायोमेट्रिक', 'फोटो', 'अंगूठा']),
        opt('POI/POA documents', L('Update my documents (POI/POA)', 'నా పత్రాలు (POI/POA) అప్‌డేట్', 'मेरे दस्तावेज़ (POI/POA) अपडेट'), ['document update', 'documents', 'poi', 'poa', 'పత్రాలు', 'दस्तावेज़']),
      ],
    },
    {
      id: 'resident_status',
      section: 'purpose',
      kind: 'choice',
      labels: L('Resident status', 'నివాస స్థితి', 'निवासी स्थिति'),
      questions: L('Do you live in India, or are you an NRI living abroad with an Indian passport?', 'మీరు భారతదేశంలో నివసిస్తున్నారా, లేక భారత పాస్‌పోర్ట్‌తో విదేశాల్లో ఉన్న NRIనా?', 'क्या आप भारत में रहते हैं, या भारतीय पासपोर्ट के साथ विदेश में रहने वाले NRI हैं?'),
      options: [
        opt('Resident Indian', L('I live in India', 'నేను భారతదేశంలో ఉంటాను', 'मैं भारत में रहता/रहती हूँ'), ['india', 'resident', 'here', 'yes', 'భారత', 'ఇండియా', 'ఇక్కడే', 'भारत', 'इंडिया', 'यहीं']),
        opt('NRI', L('NRI (living abroad)', 'NRI (విదేశాల్లో)', 'NRI (विदेश में)'), ['nri', 'abroad', 'outside india', 'foreign', 'videsh', 'విదేశ', 'विदेश', 'बाहर']),
      ],
      why: L('NRIs must use a valid Indian passport as identity proof.', 'NRIలు గుర్తింపు రుజువుగా చెల్లుబాటు అయ్యే భారత పాస్‌పోర్ట్ ఇవ్వాలి.', 'NRI को पहचान प्रमाण के रूप में वैध भारतीय पासपोर्ट देना होता है।'),
    },
    fullName({ section: 'demographic' }),
    {
      id: 'gender',
      section: 'demographic',
      kind: 'choice',
      whenAny: [ENROL, UPD('Gender')],
      labels: L('Gender', 'లింగం', 'लिंग'),
      questions: L('What is your gender — female, male, or transgender?', 'మీ లింగం ఏమిటి — స్త్రీ, పురుషుడు, లేదా ట్రాన్స్‌జెండర్?', 'आपका लिंग क्या है — महिला, पुरुष, या ट्रांसजेंडर?'),
      options: [
        opt('Female', L('Female', 'స్త్రీ', 'महिला'), ['woman', 'lady', 'girl', 'f', 'aurat', 'mahila', 'ఆడ', 'మహిళ', 'అమ్మాయి', 'स्त्री', 'औरत', 'लड़की']),
        opt('Male', L('Male', 'పురుషుడు', 'पुरुष'), ['man', 'boy', 'gents', 'm', 'purush', 'మగ', 'అబ్బాయి', 'పురుష', 'आदमी', 'लड़का', 'मर्द']),
        opt('Transgender', L('Transgender / Third gender', 'ట్రాన్స్‌జెండర్ / మూడవ లింగం', 'ट्रांसजेंडर / तृतीय लिंग'), ['third gender', 'trans', 'other', 'ట్రాన్స్', 'किन्नर', 'ट्रांस']),
      ],
    },
    dateOfBirth({ section: 'demographic', whenAny: [ENROL, UPD('Date of Birth')] }),
    {
      id: 'dob_type',
      section: 'demographic',
      kind: 'choice',
      whenAny: [ENROL, UPD('Date of Birth')],
      labels: L('Date of birth is', 'పుట్టిన తేదీ రకం', 'जन्म तिथि का प्रकार'),
      questions: L(
        'Do you have a document that shows this date of birth, like a birth certificate or 10th class certificate? Say yes or no.',
        'ఈ పుట్టిన తేదీ ఉన్న పత్రం — జనన ధృవీకరణ పత్రం లేదా 10వ తరగతి సర్టిఫికెట్ — మీ దగ్గర ఉందా? అవును లేదా లేదు అనండి.',
        'क्या आपके पास यह जन्म तिथि दिखाने वाला दस्तावेज़ है, जैसे जन्म प्रमाण पत्र या 10वीं का प्रमाण पत्र? हाँ या नहीं कहिए।',
      ),
      why: L('With a document, the date is marked "Verified". Without one it is "Declared", and some services may ask for proof later.', 'పత్రం ఉంటే తేదీ "ధృవీకరించబడింది" అని, లేకపోతే "ప్రకటించబడింది" అని నమోదు అవుతుంది.', 'दस्तावेज़ हो तो तारीख "सत्यापित" और न हो तो "घोषित" दर्ज होती है।'),
      options: [
        opt('Verified', L('Yes — Verified (I have proof)', 'అవును — ధృవీకరించబడింది (రుజువు ఉంది)', 'हाँ — सत्यापित (प्रमाण है)'), ['yes', 'have', 'i have', 'yeah', 'haan', 'avunu', 'అవును', 'ఉంది', 'हाँ', 'हां']),
        opt('Declared', L('No — Declared (no proof)', 'లేదు — ప్రకటించబడింది (రుజువు లేదు)', 'नहीं — घोषित (प्रमाण नहीं)'), ['no', "don't have", 'nahi', 'ledu', 'లేదు', 'నో', 'नहीं', 'ना']),
      ],
    },
    mobile({
      section: 'demographic',
      whenAny: [ENROL, UPD('Mobile')],
      optional: true,
      requiredWhen: [UPD('Mobile')],
      why: L('Aadhaar OTPs come to this number — very useful for banking and services. It is optional but strongly recommended.', 'ఆధార్ OTPలు ఈ నంబర్‌కు వస్తాయి — బ్యాంకు, సేవలకు చాలా ఉపయోగం. ఐచ్ఛికం, కానీ ఇవ్వడం మంచిది.', 'आधार OTP इसी नंबर पर आते हैं — बैंक और सेवाओं के लिए बहुत काम का। यह वैकल्पिक है, पर ज़रूर दें।'),
    }),
    email({ section: 'demographic', whenAny: [ENROL, UPD('Email')], requiredWhen: [UPD('Email')] }),
    {
      id: 'basis',
      section: 'basis',
      kind: 'choice',
      whenAny: [ENROL, UPD('Address')],
      labels: L('Basis of enrolment / update', 'నమోదు / అప్‌డేట్ ఆధారం', 'नामांकन / अपडेट का आधार'),
      questions: L(
        'Will you show your own documents? Or, if you do not have your own address proof, will a family member like your mother, father or spouse confirm it with their Aadhaar?',
        'మీ సొంత పత్రాలు చూపిస్తారా? లేక మీ దగ్గర చిరునామా రుజువు లేకపోతే, అమ్మ, నాన్న లేదా భార్య/భర్త వంటి కుటుంబ సభ్యులు వారి ఆధార్‌తో నిర్ధారిస్తారా?',
        'क्या आप अपने दस्तावेज़ दिखाएँगे? या अगर आपके पास पते का प्रमाण नहीं है, तो क्या माँ, पिता या जीवनसाथी जैसे परिवार के सदस्य अपने आधार से पुष्टि करेंगे?',
      ),
      why: L('UIDAI accepts either your own documents, or confirmation by the Head of Family with a relationship proof.', 'UIDAI మీ సొంత పత్రాలను లేదా సంబంధ రుజువుతో కుటుంబ పెద్ద నిర్ధారణను అంగీకరిస్తుంది.', 'UIDAI आपके अपने दस्तावेज़, या रिश्ते के प्रमाण के साथ परिवार के मुखिया की पुष्टि स्वीकार करता है।'),
      options: [
        opt('Document verification', L('My own documents', 'నా సొంత పత్రాలు', 'मेरे अपने दस्तावेज़'), ['own', 'my documents', 'documents', 'myself', 'self', 'yes', 'సొంత', 'నా పత్రాలు', 'పత్రాలు', 'अपने', 'खुद', 'दस्तावेज़']),
        opt('Head of Family', L('Family member (Head of Family) will confirm', 'కుటుంబ పెద్ద నిర్ధారిస్తారు', 'परिवार के मुखिया पुष्टि करेंगे'), ['family', 'hof', 'head of family', 'mother', 'father', 'husband', 'wife', 'parent', 'కుటుంబ', 'అమ్మ', 'నాన్న', 'భర్త', 'భార్య', 'परिवार', 'माँ', 'पिता', 'पति', 'पत्नी']),
      ],
    },
    // --- Address: PIN first so district and state fill themselves ---
    {
      id: 'pincode',
      section: 'address',
      kind: 'pincode',
      whenAny: [ENROL, UPD('Address')],
      labels: L('PIN code', 'పిన్ కోడ్', 'पिन कोड'),
      questions: L("Let's do your address. What is your area's 6-digit PIN code?", 'ఇప్పుడు చిరునామా. మీ ప్రాంతపు 6 అంకెల పిన్ కోడ్ ఏమిటి?', 'अब पता। आपके इलाके का 6 अंकों का पिन कोड क्या है?'),
      why: L('PIN code is mandatory. From it I can fill your district and state automatically.', 'పిన్ కోడ్ తప్పనిసరి. దాని నుంచి మీ జిల్లా, రాష్ట్రం నేనే నింపగలను.', 'पिन कोड ज़रूरी है। इससे मैं आपका ज़िला और राज्य अपने आप भर दूँगा।'),
      example: L('500032', '500032', '302001'),
      confirm: true,
    },
    {
      id: 'post_office',
      section: 'address',
      kind: 'text',
      whenAny: [ENROL, UPD('Address')],
      labels: L('Post office', 'పోస్ట్ ఆఫీస్', 'डाकघर'),
      questions: L('What is the name of your post office?', 'మీ పోస్ట్ ఆఫీస్ పేరు ఏమిటి?', 'आपके डाकघर का नाम क्या है?'),
      why: L('Post office is mandatory on the Aadhaar form. Your Aadhaar letter is delivered through it.', 'ఆధార్ ఫారమ్‌లో పోస్ట్ ఆఫీస్ తప్పనిసరి. మీ ఆధార్ లేఖ దాని ద్వారానే వస్తుంది.', 'आधार फ़ॉर्म में डाकघर ज़रूरी है। आपका आधार पत्र इसी से आता है।'),
      maxLength: 60,
    },
    {
      id: 'village_town_city',
      section: 'address',
      kind: 'text',
      whenAny: [ENROL, UPD('Address')],
      labels: L('Village / Town / City', 'గ్రామం / పట్టణం / నగరం', 'गाँव / कस्बा / शहर'),
      questions: L('Which village, town or city do you live in?', 'మీరు ఏ గ్రామం, పట్టణం లేదా నగరంలో ఉంటారు?', 'आप किस गाँव, कस्बे या शहर में रहते हैं?'),
      maxLength: 60,
    },
    {
      id: 'area_locality',
      section: 'address',
      kind: 'text',
      whenAny: [ENROL, UPD('Address')],
      optional: true,
      labels: L('Area / Locality / Sector', 'ప్రాంతం / కాలనీ / సెక్టార్', 'इलाका / मोहल्ला / सेक्टर'),
      questions: L('What is your area, colony or locality name?', 'మీ ప్రాంతం, కాలనీ పేరు ఏమిటి?', 'आपके इलाके या मोहल्ले का नाम क्या है?'),
      maxLength: 60,
    },
    {
      id: 'street',
      section: 'address',
      kind: 'text',
      whenAny: [ENROL, UPD('Address')],
      optional: true,
      labels: L('Street / Road / Lane', 'వీధి / రోడ్డు', 'गली / सड़क'),
      questions: L('What is your street or road name?', 'మీ వీధి లేదా రోడ్డు పేరు ఏమిటి?', 'आपकी गली या सड़क का नाम क्या है?'),
      maxLength: 60,
    },
    {
      id: 'house_no',
      section: 'address',
      kind: 'text',
      whenAny: [ENROL, UPD('Address')],
      labels: L('House no. / Building / Flat', 'ఇంటి నంబర్ / భవనం / ఫ్లాట్', 'मकान नंबर / भवन / फ़्लैट'),
      questions: L('What is your house number, building or flat number?', 'మీ ఇంటి నంబర్, భవనం లేదా ఫ్లాట్ నంబర్ ఏమిటి?', 'आपका मकान नंबर, भवन या फ़्लैट नंबर क्या है?'),
      example: L('H.No 4-12-7', 'ఇం.నం 4-12-7', 'मकान नं 12'),
      maxLength: 60,
    },
    {
      id: 'landmark',
      section: 'address',
      kind: 'text',
      whenAny: [ENROL, UPD('Address')],
      optional: true,
      labels: L('Landmark', 'ల్యాండ్‌మార్క్', 'लैंडमार्क'),
      questions: L('Is there a landmark near your house, like a temple, school or bus stop?', 'మీ ఇంటి దగ్గర గుడి, బడి, బస్ స్టాప్ వంటి గుర్తు ఏదైనా ఉందా?', 'क्या आपके घर के पास कोई पहचान की जगह है, जैसे मंदिर, स्कूल या बस स्टॉप?'),
      maxLength: 60,
    },
    {
      id: 'care_of',
      section: 'address',
      kind: 'name',
      whenAny: [ENROL, UPD('Address')],
      optional: true,
      labels: L('Care of (C/o)', 'సంరక్షణలో (C/o)', 'मार्फ़त (C/o)'),
      questions: L(
        'Should your address be "care of" someone, like your father or husband? Tell me their name, or say skip.',
        'మీ చిరునామా ఎవరి "సంరక్షణలో" (C/o) ఉండాలి — నాన్న లేదా భర్త? వారి పేరు చెప్పండి, లేకపోతే వదిలేయండి.',
        'क्या आपका पता किसी की "मार्फ़त" (C/o) होना चाहिए, जैसे पिता या पति? उनका नाम बताइए, या छोड़ो कहिए।',
      ),
      maxLength: 99,
    },
    {
      id: 'sub_district',
      section: 'address',
      kind: 'text',
      whenAny: [ENROL, UPD('Address')],
      optional: true,
      labels: L('Sub-district / Mandal / Tehsil', 'మండలం', 'तहसील / उप-ज़िला'),
      questions: L('What is your mandal or tehsil? You can skip this.', 'మీ మండలం ఏమిటి? వదిలేయవచ్చు.', 'आपकी तहसील क्या है? छोड़ भी सकते हैं।'),
      maxLength: 60,
    },
    {
      id: 'district',
      section: 'address',
      kind: 'text',
      whenAny: [ENROL, UPD('Address')],
      labels: L('District', 'జిల్లా', 'ज़िला'),
      questions: L('Which district do you live in?', 'మీరు ఏ జిల్లాలో ఉంటారు?', 'आप किस ज़िले में रहते हैं?'),
      maxLength: 60,
    },
    {
      id: 'state',
      section: 'address',
      kind: 'text',
      whenAny: [ENROL, UPD('Address')],
      labels: L('State', 'రాష్ట్రం', 'राज्य'),
      questions: L('Which state do you live in?', 'మీరు ఏ రాష్ట్రంలో ఉంటారు?', 'आप किस राज्य में रहते हैं?'),
      maxLength: 60,
    },
    // --- Documents ---
    {
      ...proofField('poi_document', L('Proof of Identity (POI)', 'గుర్తింపు రుజువు (POI)', 'पहचान का प्रमाण (POI)'), POI_DOCS,
        L('UIDAI needs one document with your name and photo.', 'మీ పేరు, ఫోటో ఉన్న ఒక పత్రం UIDAIకి కావాలి.', 'UIDAI को आपके नाम और फ़ोटो वाला एक दस्तावेज़ चाहिए।')),
      section: 'documents',
      whenAny: [ENROL, UPD('Name'), UPD('POI/POA documents')],
    },
    {
      ...proofField('poa_document', L('Proof of Address (POA)', 'చిరునామా రుజువు (POA)', 'पते का प्रमाण (POA)'), POA_DOCS,
        L('UIDAI needs one document that shows the address you told me.', 'మీరు చెప్పిన చిరునామా ఉన్న ఒక పత్రం UIDAIకి కావాలి.', 'UIDAI को आपके बताए पते वाला एक दस्तावेज़ चाहिए।')),
      section: 'documents',
      when: NOT_HOF,
      whenAny: [ENROL, UPD('Address'), UPD('POI/POA documents')],
    },
    {
      ...proofField('dob_document', L('Proof of Date of Birth', 'పుట్టిన తేదీ రుజువు', 'जन्म तिथि का प्रमाण'), DOB_DOCS,
        L('Because you said you have a birth proof, the operator will check this document.', 'మీ దగ్గర జనన రుజువు ఉందని చెప్పారు కాబట్టి, ఆపరేటర్ ఈ పత్రం చూస్తారు.', 'आपने बताया कि जन्म प्रमाण है, इसलिए ऑपरेटर यह दस्तावेज़ देखेंगे।')),
      section: 'documents',
      when: { field: 'dob_type', equals: 'Verified' },
    },
    // --- Head of Family ---
    {
      id: 'hof_name',
      section: 'hof',
      kind: 'name',
      when: { field: 'basis', equals: 'Head of Family' },
      labels: L('Head of Family name', 'కుటుంబ పెద్ద పేరు', 'परिवार के मुखिया का नाम'),
      questions: L('What is the name of the family member who will confirm your details?', 'మీ వివరాలను నిర్ధారించే కుటుంబ సభ్యుని పేరు ఏమిటి?', 'आपकी जानकारी की पुष्टि करने वाले परिवार के सदस्य का नाम क्या है?'),
      confirm: true,
    },
    {
      id: 'hof_aadhaar',
      section: 'hof',
      kind: 'aadhaar',
      when: { field: 'basis', equals: 'Head of Family' },
      labels: L('Head of Family Aadhaar number', 'కుటుంబ పెద్ద ఆధార్ నంబర్', 'परिवार के मुखिया का आधार नंबर'),
      questions: L("What is their 12-digit Aadhaar number?", 'వారి 12 అంకెల ఆధార్ నంబర్ ఏమిటి?', 'उनका 12 अंकों का आधार नंबर क्या है?'),
      confirm: true,
    },
    {
      id: 'hof_relationship',
      section: 'hof',
      kind: 'choice',
      when: { field: 'basis', equals: 'Head of Family' },
      labels: L('Relationship with you', 'మీతో సంబంధం', 'आपसे रिश्ता'),
      questions: L('How are they related to you?', 'వారు మీకు ఏమవుతారు?', 'वे आपके क्या लगते हैं?'),
      options: [
        opt('Mother', L('Mother', 'అమ్మ', 'माँ'), ['amma', 'mom', 'mummy', 'తల్లి', 'माता', 'मां']),
        opt('Father', L('Father', 'నాన్న', 'पिता'), ['nanna', 'dad', 'papa', 'తండ్రి', 'पापा']),
        opt('Legal guardian', L('Legal guardian', 'చట్టపరమైన సంరక్షకుడు', 'कानूनी अभिभावक'), ['guardian', 'సంరక్షకుడు', 'अभिभावक']),
        opt('Spouse', L('Husband / Wife', 'భర్త / భార్య', 'पति / पत्नी'), ['husband', 'wife', 'spouse', 'భర్త', 'భార్య', 'पति', 'पत्नी']),
        opt('Child/Ward', L('Son / Daughter', 'కొడుకు / కూతురు', 'बेटा / बेटी'), ['son', 'daughter', 'child', 'కొడుకు', 'కూతురు', 'बेटा', 'बेटी']),
        opt('Sibling', L('Brother / Sister', 'అన్న-తమ్ముడు / అక్క-చెల్లి', 'भाई / बहन'), ['brother', 'sister', 'అన్న', 'తమ్ముడు', 'అక్క', 'చెల్లి', 'भाई', 'बहन']),
      ],
      why: L('For a new Aadhaar the Head of Family must be mother, father or legal guardian. For an address update, spouse, child or sibling is also allowed.', 'కొత్త ఆధార్‌కు కుటుంబ పెద్ద అమ్మ, నాన్న లేదా సంరక్షకుడు అయి ఉండాలి. చిరునామా అప్‌డేట్‌కు భార్య/భర్త, పిల్లలు, తోబుట్టువులు కూడా సరే.', 'नए आधार के लिए मुखिया माँ, पिता या कानूनी अभिभावक होने चाहिए। पता अपडेट के लिए जीवनसाथी, बच्चे या भाई-बहन भी चलेंगे।'),
    },
    {
      ...proofField('por_document', L('Proof of Relationship (POR)', 'సంబంధ రుజువు (POR)', 'रिश्ते का प्रमाण (POR)'), [
        opt('Ration card', L('Ration card', 'రేషన్ కార్డు', 'राशन कार्ड'), ['ration']),
        opt('Birth certificate', L('Birth certificate', 'జనన ధృవీకరణ పత్రం', 'जन्म प्रमाण पत्र'), ['birth']),
        opt('Marriage certificate', L('Marriage certificate', 'వివాహ ధృవీకరణ పత్రం', 'विवाह प्रमाण पत्र'), ['marriage', 'పెళ్లి', 'शादी']),
        opt('Passport', L('Passport', 'పాస్‌పోర్ట్', 'पासपोर्ट')),
        opt('Other', L('Other document', 'ఇతర పత్రం', 'अन्य दस्तावेज़')),
      ], L('This document shows how you and the Head of Family are related.', 'ఈ పత్రం మీకు, కుటుంబ పెద్దకు ఉన్న సంబంధాన్ని చూపిస్తుంది.', 'यह दस्तावेज़ दिखाता है कि आप और परिवार के मुखिया का क्या रिश्ता है।')),
      section: 'hof',
      when: { field: 'basis', equals: 'Head of Family' },
    },
    {
      id: 'declaration',
      section: 'declaration',
      kind: 'consent',
      labels: L('Declaration and consent', 'ప్రకటన మరియు అంగీకారం', 'घोषणा और सहमति'),
      questions: L(
        'Last step. Do you confirm that all these details are true, and do you agree that UIDAI may verify them electronically? Say yes to agree.',
        'చివరి దశ. ఈ వివరాలన్నీ నిజమని, UIDAI వాటిని ఎలక్ట్రానిక్‌గా ధృవీకరించడానికి మీరు అంగీకరిస్తారా? అంగీకరిస్తే అవును అనండి.',
        'आख़िरी चरण। क्या आप पुष्टि करते हैं कि यह सारी जानकारी सही है, और UIDAI इसे इलेक्ट्रॉनिक रूप से सत्यापित कर सकता है? सहमत हों तो हाँ कहिए।',
      ),
      why: L('The official form has this declaration. A wrong declaration can lead to the Aadhaar being cancelled.', 'అధికారిక ఫారమ్‌లో ఈ ప్రకటన ఉంటుంది. తప్పు ప్రకటన చేస్తే ఆధార్ రద్దు కావచ్చు.', 'आधिकारिक फ़ॉर्म में यह घोषणा होती है। गलत घोषणा से आधार रद्द हो सकता है।'),
    },
  ],
  next_steps: {
    en: [
      'Print this PDF, or show it on your phone, at any Aadhaar Enrolment / Update Centre. Book a slot at appointments.uidai.gov.in or in the mAadhaar app.',
      'Carry the ORIGINAL documents you named here. The operator scans them and gives them back.',
      'New enrolment is free. Updates have a small fee listed on uidai.gov.in — pay only at the counter and ask for a receipt.',
      'Your photo, fingerprints and iris are captured at the centre. Sign or put your thumb impression on the form there.',
      'Keep the acknowledgement slip with your Enrolment ID (EID) to check status.',
    ],
    te: [
      'ఈ PDFను ప్రింట్ తీసి లేదా ఫోన్‌లో చూపించి ఏదైనా ఆధార్ నమోదు / అప్‌డేట్ కేంద్రానికి వెళ్లండి. appointments.uidai.gov.in లేదా mAadhaar యాప్‌లో స్లాట్ బుక్ చేయవచ్చు.',
      'ఇక్కడ చెప్పిన పత్రాల ఒరిజినల్స్ తీసుకెళ్లండి. ఆపరేటర్ స్కాన్ చేసి తిరిగి ఇస్తారు.',
      'కొత్త నమోదు ఉచితం. అప్‌డేట్‌లకు చిన్న రుసుము ఉంటుంది (uidai.gov.inలో ఉంది) — కౌంటర్‌లోనే చెల్లించి రసీదు తీసుకోండి.',
      'ఫోటో, వేలిముద్రలు, కనుపాప కేంద్రంలోనే తీస్తారు. అక్కడే ఫారమ్‌పై సంతకం లేదా వేలిముద్ర వేయండి.',
      'స్టేటస్ చూసుకోవడానికి నమోదు ID (EID) ఉన్న రసీదు జాగ్రత్తగా ఉంచుకోండి.',
    ],
    hi: [
      'यह PDF प्रिंट करके या फ़ोन पर दिखाकर किसी भी आधार नामांकन / अपडेट केंद्र पर जाएँ। appointments.uidai.gov.in या mAadhaar ऐप पर स्लॉट बुक कर सकते हैं।',
      'यहाँ बताए गए दस्तावेज़ों के ओरिजिनल साथ ले जाएँ। ऑपरेटर स्कैन करके लौटा देंगे।',
      'नया नामांकन मुफ़्त है। अपडेट का छोटा शुल्क uidai.gov.in पर दिया है — सिर्फ़ काउंटर पर भुगतान करें और रसीद लें।',
      'फ़ोटो, उंगलियों के निशान और आँख की स्कैनिंग केंद्र पर होती है। वहीं फ़ॉर्म पर हस्ताक्षर या अंगूठा लगाएँ।',
      'स्थिति जाँचने के लिए नामांकन ID (EID) वाली रसीद संभालकर रखें।',
    ],
  },
}

// ---------------------------------------------------------------------------
// Other forms (field ids unchanged from earlier versions)
// ---------------------------------------------------------------------------

const PHOTO = L('Passport-size photo ready', 'పాస్‌పోర్ట్ సైజు ఫోటో సిద్ధంగా ఉందా', 'पासपोर्ट साइज़ फ़ोटो तैयार है')

const idProof = (id: string, labels: Localized, options: FieldOption[] = ID_DOCS): FormField =>
  proofField(id, labels, options, L('The office checks this original document when you visit.', 'మీరు వెళ్లినప్పుడు ఈ ఒరిజినల్ పత్రాన్ని పరిశీలిస్తారు.', 'जाने पर कार्यालय यह मूल दस्तावेज़ जाँचता है।'))

const ID_PROOF = L('Identity proof', 'గుర్తింపు రుజువు', 'पहचान का प्रमाण')
const ADDRESS_PROOF = L('Address proof', 'చిరునామా రుజువు', 'पते का प्रमाण')
const DOB_PROOF = L('Date-of-birth proof', 'పుట్టిన తేదీ రుజువు', 'जन्म तिथि का प्रमाण')

export const TEMPLATES: FormTemplate[] = [
  AADHAAR,
  {
    key: 'learning-driving-licence',
    title: L('Learner driving licence', 'లెర్నర్ డ్రైవింగ్ లైసెన్స్', 'लर्नर ड्राइविंग लाइसेंस'),
    summary: L('Learner licence (Form 2) details to apply on Sarathi Parivahan.', 'సారథి పరివాహన్‌లో దరఖాస్తుకు లెర్నర్ లైసెన్స్ వివరాలు.', 'सारथी परिवहन पर आवेदन के लिए लर्नर लाइसेंस की जानकारी।'),
    source_url: 'https://sarathi.parivahan.gov.in/',
    fields: [
      fullName(),
      dateOfBirth({ why: L('You must be at least 16 for a gearless two-wheeler and 18 for a car.', 'గేర్ లేని ద్విచక్ర వాహనానికి కనీసం 16, కారుకు 18 ఏళ్లు ఉండాలి.', 'बिना गियर वाले दोपहिया के लिए कम से कम 16 और कार के लिए 18 साल होने चाहिए।') }),
      mobile(),
      address(),
      idProof('identity_proof_type', ID_PROOF),
      idProof('address_proof_type', ADDRESS_PROOF),
      idProof('age_proof_type', DOB_PROOF, DOB_DOCS),
      {
        id: 'vehicle_class',
        kind: 'choice',
        labels: L('Vehicle class', 'వాహన తరగతి', 'वाहन श्रेणी'),
        questions: L('Which vehicle do you want to learn — two-wheeler, car, or other?', 'ఏ వాహనం నేర్చుకోవాలి — ద్విచక్ర వాహనం, కారు, లేదా ఇతరం?', 'कौन सा वाहन सीखना है — दोपहिया, कार, या अन्य?'),
        options: [
          opt('Two wheeler', L('Two-wheeler', 'ద్విచక్ర వాహనం', 'दोपहिया'), ['bike', 'scooter', 'scooty', 'motorcycle', 'mcwg', 'బైక్', 'स्कूटर', 'बाइक']),
          opt('Light motor vehicle', L('Car (LMV)', 'కారు (LMV)', 'कार (LMV)'), ['car', 'lmv', 'four wheeler', 'కారు', 'कार']),
          opt('Other', L('Other', 'ఇతరం', 'अन्य')),
        ],
      },
      {
        id: 'state_or_rto',
        kind: 'text',
        labels: L('State or RTO', 'రాష్ట్రం లేదా RTO', 'राज्य या RTO'),
        questions: L('Which state or RTO office will you apply in?', 'ఏ రాష్ట్రం లేదా RTO కార్యాలయంలో దరఖాస్తు చేస్తారు?', 'आप किस राज्य या RTO कार्यालय में आवेदन करेंगे?'),
      },
      yesReady('photo_ready', PHOTO),
      yesReady('fee_receipt_ready', L('Fee receipt ready', 'ఫీజు రసీదు సిద్ధంగా ఉందా', 'शुल्क रसीद तैयार है')),
    ],
  },
  {
    key: 'passport',
    title: L('Passport', 'పాస్‌పోర్ట్', 'पासपोर्ट'),
    summary: L('Details you need for a fresh or reissue passport on Passport Seva.', 'పాస్‌పోర్ట్ సేవలో కొత్త / రీఇష్యూ పాస్‌పోర్ట్‌కు కావలసిన వివరాలు.', 'पासपोर्ट सेवा पर नए / री-इश्यू पासपोर्ट के लिए ज़रूरी जानकारी।'),
    source_url: 'https://www.passportindia.gov.in/',
    fields: [
      fullName(),
      dateOfBirth(),
      mobile(),
      address(),
      {
        id: 'application_type',
        kind: 'choice',
        labels: L('Application type', 'దరఖాస్తు రకం', 'आवेदन प्रकार'),
        questions: L('Is this your first passport, or a reissue of an old one?', 'ఇది మీ మొదటి పాస్‌పోర్టా, లేక పాతదాని రీఇష్యూనా?', 'क्या यह आपका पहला पासपोर्ट है, या पुराने का री-इश्यू?'),
        options: [
          opt('Fresh', L('First passport (fresh)', 'మొదటి పాస్‌పోర్ట్', 'पहला पासपोर्ट'), ['first', 'new', 'fresh', 'మొదటి', 'కొత్త', 'पहला', 'नया']),
          opt('Reissue', L('Reissue / renewal', 'రీఇష్యూ / రెన్యూవల్', 'री-इश्यू / नवीनीकरण'), ['renew', 'renewal', 'reissue', 'expired', 'old', 'రెన్యూ', 'పాత', 'पुराना', 'रिन्यू']),
        ],
      },
      idProof('identity_proof_type', ID_PROOF),
      idProof('address_proof_type', ADDRESS_PROOF),
      idProof('dob_proof_type', DOB_PROOF, DOB_DOCS),
      {
        id: 'passport_office',
        kind: 'text',
        labels: L('Passport office or PSK', 'పాస్‌పోర్ట్ కార్యాలయం లేదా PSK', 'पासपोर्ट कार्यालय या PSK'),
        questions: L('Which Passport Seva Kendra or city is nearest to you?', 'మీకు దగ్గరలోని పాస్‌పోర్ట్ సేవా కేంద్రం లేదా నగరం ఏది?', 'आपके सबसे पास कौन सा पासपोर्ट सेवा केंद्र या शहर है?'),
      },
      yesReady('photo_ready', PHOTO),
    ],
  },
  {
    key: 'scholarship',
    title: L('Education scholarship', 'విద్యా స్కాలర్‌షిప్', 'शिक्षा छात्रवृत्ति'),
    summary: L('Common details for National Scholarship Portal applications.', 'నేషనల్ స్కాలర్‌షిప్ పోర్టల్ దరఖాస్తుకు సాధారణ వివరాలు.', 'राष्ट्रीय छात्रवृत्ति पोर्टल आवेदन की सामान्य जानकारी।'),
    source_url: 'https://scholarships.gov.in/',
    fields: [
      fullName(),
      dateOfBirth(),
      mobile(),
      address(),
      { id: 'course', kind: 'text', labels: L('Course or class', 'కోర్సు లేదా తరగతి', 'कोर्स या कक्षा'), questions: L('Which course or class are you studying?', 'మీరు ఏ కోర్సు లేదా తరగతి చదువుతున్నారు?', 'आप कौन सा कोर्स या कक्षा पढ़ रहे हैं?') },
      { id: 'institution', kind: 'text', labels: L('Institution name', 'సంస్థ పేరు', 'संस्थान का नाम'), questions: L('What is the name of your school or college?', 'మీ స్కూల్ లేదా కాలేజీ పేరు ఏమిటి?', 'आपके स्कूल या कॉलेज का नाम क्या है?') },
      {
        id: 'academic_year',
        kind: 'choice',
        labels: L('Academic year', 'విద్యా సంవత్సరం', 'शैक्षणिक वर्ष'),
        options: [
          opt('Current', L('Current year', 'ప్రస్తుత సంవత్సరం', 'वर्तमान वर्ष'), ['this year', 'now', 'ఈ సంవత్సరం', 'इस साल']),
          opt('Previous', L('Previous year', 'గత సంవత్సరం', 'पिछला वर्ष'), ['last year', 'గత', 'पिछले']),
          opt('Other', L('Other', 'ఇతరం', 'अन्य')),
        ],
      },
      { id: 'marks_percentage', kind: 'text', labels: L('Marks or percentage', 'మార్కులు లేదా శాతం', 'अंक या प्रतिशत'), questions: L('What marks or percentage did you get last year?', 'గత సంవత్సరం మీకు ఎన్ని మార్కులు / శాతం వచ్చాయి?', 'पिछले साल आपके कितने अंक या प्रतिशत आए?') },
      {
        id: 'income_proof',
        kind: 'choice',
        labels: L('Income certificate available', 'ఆదాయ ధృవీకరణ పత్రం ఉందా', 'आय प्रमाण पत्र उपलब्ध है'),
        options: [
          opt('Yes', L('Yes', 'అవును', 'हाँ'), ['yes', 'have', 'అవును', 'ఉంది', 'हाँ']),
          opt('No', L('No', 'లేదు', 'नहीं'), ['no', 'లేదు', 'नहीं']),
          opt('Not sure', L('Not sure', 'తెలియదు', 'पता नहीं'), ['dont know', "don't know", 'తెలియదు', 'पता नहीं']),
        ],
      },
      { id: 'bank_account_number', kind: 'number', maxLength: 18, labels: L('Bank account number', 'బ్యాంక్ ఖాతా సంఖ్య', 'बैंक खाता संख्या'), confirm: true, why: L('The scholarship money is paid into this account. It must be in the student’s name and Aadhaar-seeded.', 'స్కాలర్‌షిప్ డబ్బు ఈ ఖాతాలో జమ అవుతుంది. ఇది విద్యార్థి పేరుతో, ఆధార్ లింక్ అయి ఉండాలి.', 'छात्रवृत्ति की राशि इसी खाते में आती है। यह छात्र के नाम पर और आधार से जुड़ा होना चाहिए।') },
      { id: 'ifsc_code', kind: 'ifsc', labels: L('IFSC code', 'IFSC కోడ్', 'IFSC कोड'), confirm: true, example: L('SBIN0001234', 'SBIN0001234', 'SBIN0001234') },
    ],
  },
  {
    key: 'bank-account',
    title: L('Bank account', 'బ్యాంక్ ఖాతా', 'बैंक खाता'),
    summary: L('KYC details for opening a savings account.', 'సేవింగ్స్ ఖాతా తెరవడానికి KYC వివరాలు.', 'बचत खाता खोलने के लिए KYC जानकारी।'),
    source_url: 'https://www.rbi.org.in/',
    fields: [
      fullName(),
      dateOfBirth(),
      mobile(),
      address(),
      idProof('identity_proof_type', ID_PROOF),
      idProof('address_proof_type', ADDRESS_PROOF),
      { id: 'pan_or_form60', kind: 'text', labels: L('PAN number (or "Form 60")', 'PAN నంబర్ (లేదా "ఫారం 60")', 'PAN नंबर (या "फ़ॉर्म 60")'), questions: L('What is your PAN number? If you do not have PAN, say "Form 60".', 'మీ PAN నంబర్ ఏమిటి? PAN లేకపోతే "ఫారం 60" అనండి.', 'आपका PAN नंबर क्या है? PAN न हो तो "फ़ॉर्म 60" कहिए।') },
      {
        id: 'account_type',
        kind: 'choice',
        labels: L('Account type', 'ఖాతా రకం', 'खाता प्रकार'),
        options: [
          opt('Savings', L('Savings', 'సేవింగ్స్', 'बचत'), ['saving', 'సేవింగ్', 'పొదుపు', 'बचत']),
          opt('Current', L('Current', 'కరెంట్', 'चालू'), ['business', 'चालू']),
          opt('Small account', L('Small account (no documents)', 'స్మాల్ అకౌంట్ (పత్రాలు లేకుండా)', 'स्मॉल अकाउंट (बिना दस्तावेज़)'), ['small', 'basic', 'zero balance', 'జీరో బ్యాలెన్స్', 'ज़ीरो बैलेंस']),
        ],
      },
      { id: 'initial_deposit', kind: 'number', optional: true, labels: L('Initial deposit (₹), if required', 'ప్రారంభ డిపాజిట్ (₹), అవసరమైతే', 'प्रारंभिक जमा (₹), यदि ज़रूरी हो') },
      yesReady('photo_ready', PHOTO),
    ],
  },
  {
    key: 'pan-card',
    title: L('PAN card', 'పాన్ కార్డ్', 'पैन कार्ड'),
    summary: L('Details for a new PAN (Form 49A) on NSDL / UTIITSL.', 'కొత్త PAN (ఫారం 49A) కోసం వివరాలు.', 'नए PAN (फ़ॉर्म 49A) के लिए जानकारी।'),
    source_url: 'https://www.onlineservices.nsdl.com/paam/endUserRegisterContact.html',
    fields: [
      fullName(),
      dateOfBirth(),
      mobile(),
      address(),
      fullName({ id: 'father_name', labels: L("Father's name", 'తండ్రి పేరు', 'पिता का नाम'), questions: L("What is your father's full name?", 'మీ నాన్న పూర్తి పేరు ఏమిటి?', 'आपके पिता का पूरा नाम क्या है?'), why: L("PAN form 49A needs your father's name, even for married women.", 'PAN ఫారం 49Aలో తండ్రి పేరు తప్పనిసరి, పెళ్లయిన మహిళలకు కూడా.', 'PAN फ़ॉर्म 49A में पिता का नाम ज़रूरी है, विवाहित महिलाओं के लिए भी।') }),
      idProof('identity_proof_type', ID_PROOF),
      idProof('address_proof_type', ADDRESS_PROOF),
      idProof('dob_proof_type', DOB_PROOF, DOB_DOCS),
      yesReady('photo_ready', PHOTO),
    ],
  },
  {
    key: 'gst-registration',
    title: L('GST registration', 'జీఎస్టీ రిజిస్ట్రేషన్', 'जीएसटी पंजीकरण'),
    summary: L('Basic details for GST REG-01 on gst.gov.in.', 'gst.gov.inలో GST REG-01కు ప్రాథమిక వివరాలు.', 'gst.gov.in पर GST REG-01 की बुनियादी जानकारी।'),
    source_url: 'https://www.gst.gov.in/',
    fields: [
      { id: 'business_name', kind: 'text', labels: L('Business name', 'వ్యాపార పేరు', 'व्यापार का नाम') },
      fullName({ id: 'proprietor_name', labels: L('Proprietor / authorised signatory', 'యజమాని / అధికార సంతకందారు', 'मालिक / अधिकृत हस्ताक्षरकर्ता'), questions: undefined }),
      mobile(),
      address(),
      { id: 'pan', kind: 'pan', labels: L('PAN of business or proprietor', 'వ్యాపార లేదా యజమాని PAN', 'व्यापार या मालिक का PAN'), confirm: true, example: L('ABCDE1234F', 'ABCDE1234F', 'ABCDE1234F') },
      {
        id: 'business_constitution',
        kind: 'choice',
        labels: L('Constitution of business', 'వ్యాపార స్వరూపం', 'व्यापार की संरचना'),
        options: [
          opt('Proprietorship', L('Proprietorship', 'ఏకైక యజమాని', 'एकल स्वामित्व'), ['proprietor', 'single owner', 'own business']),
          opt('Partnership', L('Partnership', 'భాగస్వామ్యం', 'साझेदारी'), ['partner']),
          opt('Company', L('Company', 'కంపెనీ', 'कंपनी'), ['pvt ltd', 'private limited', 'llp']),
          opt('Trust', L('Trust', 'ట్రస్ట్', 'ट्रस्ट')),
          opt('Other', L('Other', 'ఇతరం', 'अन्य')),
        ],
      },
      idProof('principal_place_proof', L('Principal place of business proof', 'ప్రధాన వ్యాపార స్థల రుజువు', 'मुख्य व्यापार स्थान का प्रमाण'), [
        opt('Electricity bill', L('Electricity bill', 'కరెంట్ బిల్లు', 'बिजली का बिल'), ['current bill', 'power bill']),
        opt('Rent agreement', L('Rent agreement', 'అద్దె ఒప్పందం', 'किराया अनुबंध'), ['rent', 'lease']),
        opt('Property tax receipt', L('Property tax receipt', 'ఆస్తి పన్ను రసీదు', 'संपत्ति कर रसीद'), ['property tax', 'house tax']),
        opt('Consent letter', L('Consent letter', 'సమ్మతి లేఖ', 'सहमति पत्र'), ['consent', 'noc']),
        opt('Other', L('Other', 'ఇతరం', 'अन्य')),
      ]),
      { id: 'bank_account_number', kind: 'number', maxLength: 18, labels: L('Bank account number', 'బ్యాంక్ ఖాతా సంఖ్య', 'बैंक खाता संख्या'), confirm: true },
      { id: 'ifsc_code', kind: 'ifsc', labels: L('IFSC code', 'IFSC కోడ్', 'IFSC कोड'), confirm: true },
    ],
  },
]

export const GENERIC_TEMPLATE: FormTemplate = {
  key: 'generic',
  title: L('Application details', 'దరఖాస్తు వివరాలు', 'आवेदन विवरण'),
  source_url: '',
  is_generic: true,
  fields: [fullName(), dateOfBirth(), mobile(), address()],
}

const ALIASES: Record<string, string> = {
  'learner-licence': 'learning-driving-licence',
  'learning-licence': 'learning-driving-licence',
  'driving-licence': 'learning-driving-licence',
  'aadhaar-update': 'aadhaar-card',
  aadhaar: 'aadhaar-card',
  bank: 'bank-account',
  'savings-account': 'bank-account',
  'scholarship-otr': 'scholarship',
  gst: 'gst-registration',
  pan: 'pan-card',
}

export function resolveTemplateKey(key?: string | null): string {
  if (!key) return ''
  return ALIASES[key] ?? key
}

export function findTemplate(key?: string | null): FormTemplate {
  const resolved = resolveTemplateKey(key)
  return TEMPLATES.find((t) => t.key === resolved) ?? GENERIC_TEMPLATE
}

export function isKnownTemplate(key?: string | null): boolean {
  const resolved = resolveTemplateKey(key)
  return TEMPLATES.some((t) => t.key === resolved)
}

/** Words people use to ask for a form, in all three languages. Used to start a form from chat. */
export const FORM_TRIGGERS: Record<string, string[]> = {
  'aadhaar-card': ['aadhaar', 'aadhar', 'adhar', 'uidai', 'ఆధార్', 'ఆధార', 'आधार'],
  'pan-card': ['pan card', 'pan application', 'permanent account number', 'పాన్ కార్డ్', 'పాన్ కార్డు', 'ప్యాన్', 'पैन कार्ड', 'पैन', 'पान कार्ड'],
  passport: ['passport', 'పాస్‌పోర్ట్', 'పాస్పోర్ట్', 'पासपोर्ट'],
  'learning-driving-licence': ['driving licence', 'driving license', 'learner licence', 'learner license', 'learning licence', 'llr', 'డ్రైవింగ్', 'లెర్నర్', 'లైసెన్స్', 'ड्राइविंग', 'लर्नर', 'लाइसेंस'],
  scholarship: ['scholarship', 'nsp', 'స్కాలర్‌షిప్', 'స్కాలర్షిప్', 'ఉపకార వేతనం', 'छात्रवृत्ति', 'स्कॉलरशिप'],
  'bank-account': ['bank account', 'savings account', 'open account', 'బ్యాంక్ ఖాతా', 'బ్యాంకు ఖాతా', 'బ్యాంక్ అకౌంట్', 'बैंक खाता', 'बैंक अकाउंट'],
  'gst-registration': ['gst', 'జీఎస్టీ', 'जीएसटी'],
}

const APPLY_WORDS = /\b(apply|applying|application|fill|filling|form|register|registration|enrol|enroll|get|make|need|want|new|update|change|correct|help|start|open)\b|దరఖాస్తు|అప్లై|నింప|కావాలి|కొత్త|మార్చ|అప్‌డేట్|సహాయం|ఫారమ్|ఫారం|आवेदन|अप्लाई|भर|चाहिए|बनवा|नया|बदल|अपडेट|मदद|फ़ॉर्म|फॉर्म/iu

/** Detects "I want to apply for Aadhaar" style requests. Returns a template key or null. */
export function detectFormRequest(text: string): string | null {
  const value = text.toLowerCase()
  if (!APPLY_WORDS.test(value)) return null
  // Questions *about* a form ("what is the passport fee?") are not requests to fill it.
  if (/\b(fee|fees|cost|price|how much|how long|status|track|when will)\b|ఫీజు|ఎంత|ధర|शुल्क|फीस|कितना|कितने/iu.test(value)) return null
  const isQuestion = /^\s*(what|which|how|when|where|why|who|is|are|can|does|do)\b/.test(value) || value.trim().endsWith('?')
  const strongAsk = /\b(apply|fill|help me|start|i want|i need|want to|need to|make my|get my|get a|update my|change my|correct my)\b|దరఖాస్తు చేయ|నింపాలి|కావాలి|సహాయం చేయ|आवेदन कर|भरना|चाहिए|बनवाना|मदद कर/iu.test(value)
  if (isQuestion && !strongAsk) return null
  for (const [key, triggers] of Object.entries(FORM_TRIGGERS)) {
    if (triggers.some((t) => value.includes(t))) return key
  }
  return null
}
