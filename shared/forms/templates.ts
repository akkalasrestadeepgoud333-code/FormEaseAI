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
      why: L('For an update, UIDAI needs to know which Aadhaar to change. We do not save it or send it to the AI. It goes only into your PDF.', 'అప్‌డేట్‌కు ఏ ఆధార్ మార్చాలో UIDAIకి తెలియాలి. దీన్ని మేము దాచము, AIకి పంపము. ఇది మీ PDFలో మాత్రమే వస్తుంది.', 'अपडेट के लिए UIDAI को पता होना चाहिए कि कौन सा आधार बदलना है। हम इसे न सेव करते हैं, न AI को भेजते हैं। यह सिर्फ़ आपकी PDF में जाता है।'),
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
        opt('Verified', L('Yes — Verified (I have proof)', 'అవును — ధృవీకరించబడింది (రుజువు ఉంది)', 'हाँ — सत्यापित (प्रमाण है)'), ['yes', 'have', 'i have', 'yeah', 'haan', 'avunu', 'అవును', 'ఉంది', 'हाँ', 'हां', 'certificate', 'proof', 'document', 'i have proof', 'సర్టిఫికెట్', 'పత్రం', 'రుజువు', 'प्रमाण पत्र', 'प्रमाण', 'सर्टिफिकेट', 'दस्तावेज़', 'दस्तावेज', 'मेरे पास', 'है']),
        opt('Declared', L('No — Declared (no proof)', 'లేదు — ప్రకటించబడింది (రుజువు లేదు)', 'नहीं — घोषित (प्रमाण नहीं)'), ['no', "don't have", 'nahi', 'ledu', 'లేదు', 'నో', 'नहीं', 'ना', 'no proof', 'not have', 'నా దగ్గర లేదు', 'नहीं है']),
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

// ---------------------------------------------------------------------------
// Telangana / Andhra Pradesh MeeSeva certificate applications (Tahsildar office)
// Built from the official application forms: Income (2019050740), Caste (2019050786),
// Residence (2019050787) and the CDMA Death Certificate application.
// ---------------------------------------------------------------------------

/** Re-use the Aadhaar address questions (PIN first, so district and state fill themselves). */
function addressField(id: string, extra: Partial<FormField> = {}): FormField {
  const source = AADHAAR.fields.find((f) => f.id === id)
  if (!source) throw new Error(`unknown address field ${id}`)
  const { whenAny: _skip, section: _section, ...rest } = source
  return { ...rest, ...extra }
}

const POSTAL_ADDRESS = (section?: string): FormField[] =>
  ['pincode', 'village_town_city', 'area_locality', 'house_no', 'district', 'state'].map((id) => addressField(id, section ? { section } : {}))

const GENDER = (id = 'gender', labels = L('Sex', 'లింగం', 'लिंग')): FormField => ({
  id,
  kind: 'choice',
  labels,
  options: [
    opt('Male', L('Male', 'పురుషుడు', 'पुरुष'), ['man', 'boy', 'gents', 'm', 'మగ', 'అబ్బాయి', 'పురుష', 'आदमी', 'लड़का']),
    opt('Female', L('Female', 'స్త్రీ', 'महिला'), ['woman', 'lady', 'girl', 'f', 'ఆడ', 'మహిళ', 'అమ్మాయి', 'स्त्री', 'औरत', 'लड़की']),
    opt('Transgender', L('Transgender', 'ట్రాన్స్‌జెండర్', 'ट्रांसजेंडर'), ['third gender', 'trans', 'other', 'किन्नर']),
  ],
})

const MEESEVA_URL = 'https://ts.meeseva.telangana.gov.in/'

/** Questions 1–8 that every Tahsildar certificate application starts with. */
function tahsildarBase(): FormField[] {
  return [
    {
      id: 'mandal',
      section: 'office',
      kind: 'text',
      labels: L('Tahsildar office (Mandal / Taluka)', 'తహసీల్దార్ కార్యాలయం (మండలం)', 'तहसीलदार कार्यालय (मंडल / तालुका)'),
      questions: L('Which mandal is your Tahsildar office in?', 'మీ తహసీల్దార్ కార్యాలయం ఏ మండలంలో ఉంది?', 'आपका तहसीलदार कार्यालय किस मंडल में है?'),
      why: L('The application is addressed to the Tahsildar of the mandal where your family normally lives.', 'మీ కుటుంబం సాధారణంగా నివసించే మండల తహసీల్దార్‌కు ఈ దరఖాస్తు పెడతారు.', 'यह आवेदन उस मंडल के तहसीलदार को दिया जाता है जहाँ आपका परिवार सामान्य रूप से रहता है।'),
      example: L('Hanamkonda', 'హనుమకొండ', 'Hanamkonda'),
      maxLength: 60,
    },
    fullName({ section: 'applicant', labels: L('Name of the applicant in full', 'దరఖాస్తుదారుని పూర్తి పేరు', 'आवेदक का पूरा नाम') }),
    {
      id: 'ssid',
      section: 'applicant',
      kind: 'text',
      optional: true,
      labels: L('SSID number', 'SSID నంబర్', 'SSID नंबर'),
      questions: L('Do you have an SSID number from the family survey? Tell me the number, or say skip.', 'కుటుంబ సర్వే నుంచి వచ్చిన SSID నంబర్ ఉందా? నంబర్ చెప్పండి, లేకపోతే వదిలేయండి.', 'क्या आपके पास परिवार सर्वे का SSID नंबर है? नंबर बताइए, या छोड़ो कहिए।'),
      why: L('The office checks this number in the family survey (MPHS) records. If you do not know it, they can find it at the office.', 'కార్యాలయం ఈ నంబర్‌ను కుటుంబ సర్వే (MPHS) రికార్డుల్లో చూస్తుంది. తెలియకపోతే కార్యాలయంలో కనుగొనగలరు.', 'कार्यालय यह नंबर परिवार सर्वे (MPHS) रिकॉर्ड में जाँचता है। न पता हो तो कार्यालय में मिल सकता है।'),
      maxLength: 30,
    },
    { ...GENDER(), section: 'applicant' },
    {
      id: 'relation_type',
      section: 'applicant',
      kind: 'choice',
      labels: L("Father's / Grandfather's / Husband's name — which one", 'తండ్రి / తాత / భర్త — ఎవరి పేరు', 'पिता / दादा / पति — किसका नाम'),
      questions: L("Whose name will you give — your father's, grandfather's or husband's?", 'ఎవరి పేరు ఇస్తారు — నాన్న, తాత లేదా భర్త?', 'आप किसका नाम देंगे — पिता, दादा या पति?'),
      options: [
        opt('Father', L('Father', 'నాన్న', 'पिता'), ['nanna', 'dad', 'papa', 'తండ్రి', 'पापा']),
        opt('Grandfather', L('Grandfather', 'తాత', 'दादा'), ['grand father', 'thatha', 'తాతయ్య', 'दादाजी']),
        opt('Husband', L('Husband', 'భర్త', 'पति'), ['husband', 'భర్త', 'पति']),
      ],
    },
    fullName({
      id: 'relative_name',
      section: 'applicant',
      labels: L("Father's / Grandfather's / Husband's name", 'తండ్రి / తాత / భర్త పేరు', 'पिता / दादा / पति का नाम'),
      questions: L('What is their full name?', 'వారి పూర్తి పేరు ఏమిటి?', 'उनका पूरा नाम क्या है?'),
      why: L('The certificate shows you as son, daughter or wife of this person.', 'సర్టిఫికెట్‌లో మీరు వీరి కుమారుడు / కుమార్తె / భార్య అని ఉంటుంది.', 'प्रमाण पत्र में आपको इनका बेटा, बेटी या पत्नी लिखा जाता है।'),
    }),
    {
      id: 'relative_ssid',
      section: 'applicant',
      kind: 'text',
      optional: true,
      labels: L("Their SSID number", 'వారి SSID నంబర్', 'उनका SSID नंबर'),
      questions: L('Their SSID number, if you know it. Otherwise say skip.', 'వారి SSID నంబర్ తెలిస్తే చెప్పండి, లేకపోతే వదిలేయండి.', 'उनका SSID नंबर पता हो तो बताइए, नहीं तो छोड़ो कहिए।'),
      maxLength: 30,
    },
    ...POSTAL_ADDRESS('address'),
    {
      id: 'same_residence',
      section: 'address',
      kind: 'yesno',
      labels: L('Ordinary place of residence is the same as postal address', 'సాధారణ నివాసం పై చిరునామానే', 'सामान्य निवास यही डाक पता है'),
      questions: L('Do you and your family normally live at this same address? Say yes or no.', 'మీరు, మీ కుటుంబం సాధారణంగా ఇదే చిరునామాలో ఉంటారా? అవును లేదా కాదు అనండి.', 'क्या आप और आपका परिवार आमतौर पर इसी पते पर रहते हैं? हाँ या नहीं कहिए।'),
    },
    {
      id: 'ordinary_residence',
      section: 'address',
      kind: 'text',
      when: { field: 'same_residence', equals: 'No' },
      labels: L('Ordinary place of residence', 'సాధారణ నివాస స్థలం', 'सामान्य निवास स्थान'),
      questions: L('Where do you normally live? Tell me the village or town, mandal and district.', 'మీరు సాధారణంగా ఎక్కడ ఉంటారు? గ్రామం లేదా పట్టణం, మండలం, జిల్లా చెప్పండి.', 'आप आमतौर पर कहाँ रहते हैं? गाँव या शहर, मंडल और ज़िला बताइए।'),
      maxLength: 150,
    },
    dateOfBirth({
      section: 'applicant',
      optional: true,
      questions: L("What is your date of birth? If you don't know it, say skip.", 'మీ పుట్టిన తేదీ ఏమిటి? తెలియకపోతే వదిలేయండి.', 'आपकी जन्म तिथि क्या है? पता न हो तो छोड़ो कहिए।'),
      why: L('The form asks for age and date of birth. If you do not know the exact date, the approximate year of birth is accepted.', 'ఫారమ్‌లో వయస్సు, పుట్టిన తేదీ అడుగుతారు. సరైన తేదీ తెలియకపోతే సుమారు పుట్టిన సంవత్సరం సరిపోతుంది.', 'फ़ॉर्म में उम्र और जन्म तिथि पूछी जाती है। सही तारीख न पता हो तो लगभग जन्म वर्ष चलेगा।'),
    }),
    {
      id: 'approx_birth_year',
      section: 'applicant',
      kind: 'number',
      maxLength: 4,
      when: { field: '_skip_date_of_birth', equals: '1' },
      labels: L('Approximate year of birth', 'సుమారు పుట్టిన సంవత్సరం', 'लगभग जन्म वर्ष'),
      questions: L('No problem. About which year were you born? For example 1985.', 'పర్వాలేదు. సుమారు ఏ సంవత్సరంలో పుట్టారు? ఉదా. 1985.', 'कोई बात नहीं। लगभग किस साल पैदा हुए थे? जैसे 1985।'),
    },
  ]
}

const TAHSILDAR_SECTIONS = [
  { id: 'office', labels: L('To the Tahsildar', 'తహసీల్దార్‌కు', 'तहसीलदार को') },
  { id: 'applicant', labels: L('1–5, 8. Applicant', '1–5, 8. దరఖాస్తుదారు', '1–5, 8. आवेदक') },
  { id: 'address', labels: L('6–7. Address', '6–7. చిరునామా', '6–7. पता') },
  { id: 'details', labels: L('9–11. Certificate details', '9–11. సర్టిఫికెట్ వివరాలు', '9–11. प्रमाण पत्र विवरण') },
  { id: 'declaration', labels: L('Declaration', 'ప్రకటన', 'घोषणा') },
]

const IPC_DECLARATION: FormField = {
  id: 'declaration',
  section: 'declaration',
  kind: 'consent',
  labels: L('Declaration', 'ప్రకటన', 'घोषणा'),
  questions: L(
    'Last step. Do you declare that all this information is true? Giving false information is punishable under the law (IPC sections 199 and 200, as printed on the form). Say yes to agree.',
    'చివరి దశ. ఈ సమాచారం అంతా నిజమని ప్రకటిస్తున్నారా? తప్పుడు సమాచారం ఇస్తే చట్ట ప్రకారం శిక్ష ఉంటుంది (ఫారమ్‌లో ఉన్నట్లు IPC సెక్షన్లు 199, 200). అంగీకరిస్తే అవును అనండి.',
    'आख़िरी चरण। क्या आप घोषणा करते हैं कि यह सारी जानकारी सही है? गलत जानकारी देना कानून के तहत दंडनीय है (फ़ॉर्म में लिखी IPC धारा 199 और 200)। सहमत हों तो हाँ कहिए।',
  ),
}

const RATION_CARD: FormField = {
  id: 'ration_card',
  section: 'details',
  kind: 'yesno',
  labels: L('Ration card copy available', 'రేషన్ కార్డు కాపీ ఉంది', 'राशन कार्ड की कॉपी है'),
  questions: L('Do you have your family ration card? A copy is attached with the application.', 'మీ కుటుంబ రేషన్ కార్డు ఉందా? దరఖాస్తుతో కాపీ జతచేయాలి.', 'क्या आपके पास परिवार का राशन कार्ड है? आवेदन के साथ इसकी कॉपी लगती है।'),
  why: L('The office uses the ration card to check that your family lives in this mandal.', 'మీ కుటుంబం ఈ మండలంలో ఉంటుందని రేషన్ కార్డుతో కార్యాలయం నిర్ధారిస్తుంది.', 'कार्यालय राशन कार्ड से जाँचता है कि आपका परिवार इसी मंडल में रहता है।'),
}

const MEESEVA_STEPS = {
  en: [
    'Take this PDF to any MeeSeva centre (or apply at ts.meeseva.telangana.gov.in; in Andhra Pradesh use ap.meeseva.gov.in). Sign it at the centre.',
    'Carry the originals and one photocopy of your ration card, Aadhaar and any proof you mentioned.',
    'Pay the MeeSeva fee only at the counter and keep the receipt with the application number.',
    'The Tahsildar office verifies the details (sometimes with a field visit). You get an SMS when the certificate is ready to download or collect.',
  ],
  te: [
    'ఈ PDFను ఏదైనా మీసేవ కేంద్రానికి తీసుకెళ్లండి (లేదా ts.meeseva.telangana.gov.inలో దరఖాస్తు చేయండి; ఆంధ్రప్రదేశ్‌లో ap.meeseva.gov.in). కేంద్రంలో సంతకం చేయండి.',
    'రేషన్ కార్డు, ఆధార్, మీరు చెప్పిన రుజువుల ఒరిజినల్స్, ఒక్కో జిరాక్స్ తీసుకెళ్లండి.',
    'మీసేవ ఫీజు కౌంటర్‌లో మాత్రమే చెల్లించి, దరఖాస్తు నంబర్ ఉన్న రసీదు ఉంచుకోండి.',
    'తహసీల్దార్ కార్యాలయం వివరాలు ధృవీకరిస్తుంది (కొన్నిసార్లు ఇంటికి వస్తారు). సర్టిఫికెట్ సిద్ధమైనప్పుడు SMS వస్తుంది.',
  ],
  hi: [
    'यह PDF किसी भी मीसेवा केंद्र पर ले जाएँ (या ts.meeseva.telangana.gov.in पर आवेदन करें; आंध्र प्रदेश में ap.meeseva.gov.in)। केंद्र पर हस्ताक्षर करें।',
    'राशन कार्ड, आधार और बताए गए प्रमाणों के ओरिजिनल और एक-एक फ़ोटोकॉपी साथ ले जाएँ।',
    'मीसेवा शुल्क सिर्फ़ काउंटर पर दें और आवेदन नंबर वाली रसीद रखें।',
    'तहसीलदार कार्यालय जानकारी की जाँच करता है (कभी-कभी घर आकर)। प्रमाण पत्र तैयार होने पर SMS आता है।',
  ],
}

const INCOME_CERTIFICATE: FormTemplate = {
  key: 'income-certificate',
  title: L('Income certificate', 'ఆదాయ ధృవీకరణ పత్రం', 'आय प्रमाण पत्र'),
  summary: L('Tahsildar / MeeSeva application for an income certificate.', 'తహసీల్దార్ / మీసేవ ఆదాయ ధృవీకరణ పత్రం దరఖాస్తు.', 'तहसीलदार / मीसेवा आय प्रमाण पत्र आवेदन।'),
  source_url: MEESEVA_URL,
  official_form_name: 'Form of Application for Issue of Certificate relating to Income (Tahsildar / MeeSeva)',
  sections: TAHSILDAR_SECTIONS,
  fields: [
    ...tahsildarBase(),
    {
      id: 'purpose',
      section: 'details',
      kind: 'choice',
      labels: L('9. Purpose of income certificate', '9. ఆదాయ ధృవీకరణ పత్రం ఎందుకు', '9. आय प्रमाण पत्र का उद्देश्य'),
      questions: L('Why do you need the income certificate — scholarship or fee reimbursement, a job, a loan, a government scheme, or something else?', 'ఆదాయ ధృవీకరణ పత్రం ఎందుకు కావాలి — స్కాలర్‌షిప్ / ఫీజు రీయింబర్స్‌మెంట్, ఉద్యోగం, లోన్, ప్రభుత్వ పథకం, లేక ఇంకేదైనా?', 'आय प्रमाण पत्र किसलिए चाहिए — छात्रवृत्ति / फ़ीस प्रतिपूर्ति, नौकरी, लोन, सरकारी योजना, या कुछ और?'),
      options: [
        opt('Scholarship / fee reimbursement', L('Scholarship / fee reimbursement', 'స్కాలర్‌షిప్ / ఫీజు రీయింబర్స్‌మెంట్', 'छात्रवृत्ति / फ़ीस प्रतिपूर्ति'), ['scholarship', 'fee', 'education', 'study', 'college', 'school', 'స్కాలర్', 'ఫీజు', 'చదువు', 'छात्रवृत्ति', 'पढ़ाई', 'फ़ीस']),
        opt('Employment', L('Job', 'ఉద్యోగం', 'नौकरी'), ['job', 'employment', 'work', 'ఉద్యోగ', 'नौकरी']),
        opt('Bank loan', L('Bank loan', 'బ్యాంక్ లోన్', 'बैंक लोन'), ['loan', 'bank', 'లోన్', 'రుణం', 'लोन', 'ऋण']),
        opt('Government scheme', L('Government scheme / pension', 'ప్రభుత్వ పథకం / పింఛన్', 'सरकारी योजना / पेंशन'), ['scheme', 'pension', 'welfare', 'పథకం', 'పింఛన్', 'योजना', 'पेंशन']),
        opt('Other', L('Other', 'ఇతరం', 'अन्य')),
      ],
    },
    {
      id: 'annual_income',
      section: 'details',
      kind: 'number',
      maxLength: 9,
      labels: L('10. Income claimed per year (₹, as per ration card)', '10. సంవత్సర ఆదాయం (₹, రేషన్ కార్డు ప్రకారం)', '10. वार्षिक आय (₹, राशन कार्ड के अनुसार)'),
      questions: L("What is your family's total income in one year, in rupees?", 'మీ కుటుంబం మొత్తం సంవత్సర ఆదాయం ఎన్ని రూపాయలు?', 'आपके परिवार की कुल सालाना आय कितने रुपये है?'),
      why: L('This is the amount printed on the certificate. It should match your ration card and what the officer finds.', 'సర్టిఫికెట్‌పై ఈ మొత్తమే ఉంటుంది. ఇది రేషన్ కార్డు, అధికారి విచారణతో సరిపోవాలి.', 'प्रमाण पत्र पर यही राशि लिखी जाती है। यह राशन कार्ड और अधिकारी की जाँच से मेल खानी चाहिए।'),
      example: L('60000', '60000', '60000'),
      confirm: true,
    },
    RATION_CARD,
    {
      id: 'land_records',
      section: 'details',
      kind: 'yesno',
      labels: L('Land record (pattadar passbook) available', 'భూమి రికార్డు (పట్టాదార్ పాస్‌బుక్) ఉంది', 'ज़मीन का रिकॉर्ड (पट्टादार पासबुक) है'),
      questions: L('Does your family own farm land with a pattadar passbook? Say yes or no.', 'మీ కుటుంబానికి పట్టాదార్ పాస్‌బుక్ ఉన్న భూమి ఉందా? అవును లేదా కాదు అనండి.', 'क्या आपके परिवार के पास पट्टादार पासबुक वाली ज़मीन है? हाँ या नहीं कहिए।'),
    },
    IPC_DECLARATION,
  ],
  next_steps: MEESEVA_STEPS,
}

const CASTE_CERTIFICATE: FormTemplate = {
  key: 'caste-certificate',
  title: L('Caste certificate (SC / ST / BC)', 'కుల ధృవీకరణ పత్రం (SC / ST / BC)', 'जाति प्रमाण पत्र (SC / ST / BC)'),
  summary: L('Tahsildar / MeeSeva application for a caste certificate.', 'తహసీల్దార్ / మీసేవ కుల ధృవీకరణ పత్రం దరఖాస్తు.', 'तहसीलदार / मीसेवा जाति प्रमाण पत्र आवेदन।'),
  source_url: MEESEVA_URL,
  official_form_name: 'Form of Application for Issue of Caste Certificate relating to Scheduled Caste / Scheduled Tribe / Backward Classes',
  sections: TAHSILDAR_SECTIONS,
  fields: [
    ...tahsildarBase(),
    {
      id: 'previous_certificate',
      section: 'details',
      kind: 'yesno',
      labels: L('9. Caste certificate issued in the past', '9. గతంలో కుల ధృవీకరణ పత్రం వచ్చిందా', '9. पहले जाति प्रमाण पत्र मिला था'),
      questions: L('Were you given a caste certificate before, by any office? Say yes or no.', 'మీకు గతంలో ఏదైనా కార్యాలయం కుల ధృవీకరణ పత్రం ఇచ్చిందా? అవును లేదా కాదు అనండి.', 'क्या आपको पहले किसी कार्यालय से जाति प्रमाण पत्र मिला था? हाँ या नहीं कहिए।'),
      why: L('If yes, attach a copy — it makes verification much faster.', 'ఉంటే, దాని కాపీ జతచేయండి — ధృవీకరణ త్వరగా అవుతుంది.', 'अगर हाँ, तो उसकी कॉपी लगाएँ — जाँच जल्दी होती है।'),
    },
    {
      id: 'category',
      section: 'details',
      kind: 'choice',
      labels: L('10. Category claimed', '10. కోరుతున్న వర్గం', '10. दावा की गई श्रेणी'),
      questions: L('Which category — SC, ST, or BC? For BC, also say the group: A, B, C, D or E.', 'ఏ వర్గం — SC, ST, లేక BC? BC అయితే గ్రూప్ కూడా చెప్పండి: A, B, C, D లేదా E.', 'कौन सी श्रेणी — SC, ST, या BC? BC हो तो ग्रुप भी बताइए: A, B, C, D या E।'),
      options: [
        opt('SC', L('SC (Scheduled Caste)', 'SC (షెడ్యూల్డ్ కులం)', 'SC (अनुसूचित जाति)'), ['sc', 'scheduled caste', 'ఎస్సీ', 'एससी', 'अनुसूचित जाति']),
        opt('ST', L('ST (Scheduled Tribe)', 'ST (షెడ్యూల్డ్ తెగ)', 'ST (अनुसूचित जनजाति)'), ['st', 'scheduled tribe', 'tribal', 'ఎస్టీ', 'గిరిజన', 'एसटी', 'जनजाति']),
        opt('BC-A', L('BC-A', 'BC-A', 'BC-A'), ['bc a', 'bca', 'బీసీ ఏ', 'बीसी ए']),
        opt('BC-B', L('BC-B', 'BC-B', 'BC-B'), ['bc b', 'bcb', 'బీసీ బీ', 'बीसी बी']),
        opt('BC-C', L('BC-C', 'BC-C', 'BC-C'), ['bc c', 'bcc', 'బీసీ సీ', 'बीसी सी']),
        opt('BC-D', L('BC-D', 'BC-D', 'BC-D'), ['bc d', 'bcd', 'బీసీ డీ', 'बीसी डी']),
        opt('BC-E', L('BC-E', 'BC-E', 'BC-E'), ['bc e', 'bce', 'బీసీ ఈ', 'बीसी ई']),
      ],
    },
    {
      id: 'caste_name',
      section: 'details',
      kind: 'text',
      labels: L('10. Caste / sub-caste claimed', '10. కులం / ఉపకులం', '10. जाति / उपजाति'),
      questions: L('What is the name of your caste and sub-caste?', 'మీ కులం, ఉపకులం పేరు ఏమిటి?', 'आपकी जाति और उपजाति का नाम क्या है?'),
      why: L('The exact caste name is printed on the certificate, so say it as written in your family records.', 'సర్టిఫికెట్‌పై కులం పేరు అలాగే ఉంటుంది, కాబట్టి మీ కుటుంబ రికార్డుల్లో ఉన్నట్లు చెప్పండి.', 'प्रमाण पत्र पर जाति का नाम वैसा ही छपता है, इसलिए परिवार के रिकॉर्ड में जैसा लिखा है वैसा बताइए।'),
      maxLength: 60,
    },
    {
      id: 'education_certificate',
      section: 'details',
      kind: 'yesno',
      labels: L('11. School certificate showing caste available', '11. కులం ఉన్న స్కూల్ సర్టిఫికెట్ ఉంది', '11. जाति वाला स्कूल प्रमाण पत्र है'),
      questions: L('Do you have a school certificate — like the Transfer Certificate or study certificate — that shows your caste?', 'మీ కులం ఉన్న స్కూల్ సర్టిఫికెట్ — TC లేదా స్టడీ సర్టిఫికెట్ — ఉందా?', 'क्या आपके पास ऐसा स्कूल प्रमाण पत्र है — जैसे TC या अध्ययन प्रमाण पत्र — जिसमें जाति लिखी हो?'),
      why: L('The officer checks the caste on your Transfer Certificate (school leaving certificate).', 'అధికారి మీ TC (స్కూల్ లీవింగ్ సర్టిఫికెట్)లో కులాన్ని తనిఖీ చేస్తారు.', 'अधिकारी आपके TC (स्कूल छोड़ने के प्रमाण पत्र) में जाति जाँचते हैं।'),
    },
    RATION_CARD,
    IPC_DECLARATION,
  ],
  next_steps: MEESEVA_STEPS,
}

const RESIDENCE_CERTIFICATE: FormTemplate = {
  key: 'residence-certificate',
  title: L('Residence certificate', 'నివాస ధృవీకరణ పత్రం', 'निवास प्रमाण पत्र'),
  summary: L('Tahsildar / MeeSeva application for a residence certificate.', 'తహసీల్దార్ / మీసేవ నివాస ధృవీకరణ పత్రం దరఖాస్తు.', 'तहसीलदार / मीसेवा निवास प्रमाण पत्र आवेदन।'),
  source_url: MEESEVA_URL,
  official_form_name: 'Form of Application for Issue of Certificate relating to Residence (Tahsildar / MeeSeva)',
  sections: TAHSILDAR_SECTIONS,
  fields: [
    ...tahsildarBase(),
    {
      id: 'purpose',
      section: 'details',
      kind: 'choice',
      labels: L('9. Purpose of residence certificate', '9. నివాస ధృవీకరణ పత్రం ఎందుకు', '9. निवास प्रमाण पत्र का उद्देश्य'),
      questions: L('Why do you need the residence certificate — education, a job, passport, bank, or something else?', 'నివాస ధృవీకరణ పత్రం ఎందుకు కావాలి — చదువు, ఉద్యోగం, పాస్‌పోర్ట్, బ్యాంక్, లేక ఇంకేదైనా?', 'निवास प्रमाण पत्र किसलिए चाहिए — पढ़ाई, नौकरी, पासपोर्ट, बैंक, या कुछ और?'),
      options: [
        opt('Education', L('Education / admission', 'చదువు / అడ్మిషన్', 'पढ़ाई / दाख़िला'), ['education', 'admission', 'college', 'school', 'scholarship', 'చదువు', 'అడ్మిషన్', 'पढ़ाई', 'दाख़िला']),
        opt('Employment', L('Job', 'ఉద్యోగం', 'नौकरी'), ['job', 'employment', 'ఉద్యోగ', 'नौकरी']),
        opt('Passport', L('Passport', 'పాస్‌పోర్ట్', 'पासपोर्ट'), ['passport']),
        opt('Bank', L('Bank', 'బ్యాంక్', 'बैंक'), ['bank', 'account', 'loan']),
        opt('Other', L('Other', 'ఇతరం', 'अन्य')),
      ],
    },
    {
      id: 'years_at_address',
      section: 'details',
      kind: 'number',
      maxLength: 3,
      labels: L('10. Living at this address for (years)', '10. ఈ చిరునామాలో ఎన్ని సంవత్సరాలుగా', '10. इस पते पर कितने साल से'),
      questions: L('For how many years have you lived at this address?', 'ఈ చిరునామాలో ఎన్ని సంవత్సరాలుగా ఉంటున్నారు?', 'आप कितने साल से इस पते पर रह रहे हैं?'),
      example: L('12', '12', '12'),
    },
    {
      id: 'residence_proof',
      section: 'details',
      kind: 'choice',
      labels: L('Proof of residence enclosed', 'జతచేసే నివాస రుజువు', 'संलग्न निवास प्रमाण'),
      questions: L('Which proof will you attach — ration card, telephone bill, bank passbook, or property tax notice?', 'ఏ రుజువు జతచేస్తారు — రేషన్ కార్డు, ఫోన్ బిల్లు, బ్యాంక్ పాస్‌బుక్, లేక ఇంటి పన్ను నోటీసు?', 'कौन सा प्रमाण लगाएँगे — राशन कार्ड, फ़ोन बिल, बैंक पासबुक, या संपत्ति कर नोटिस?'),
      options: [
        opt('Ration card', L('Ration card', 'రేషన్ కార్డు', 'राशन कार्ड'), ['ration', 'రేషన్', 'राशन']),
        opt('Telephone bill', L('Telephone bill', 'ఫోన్ బిల్లు', 'फ़ोन बिल'), ['phone bill', 'telephone', 'landline', 'ఫోన్', 'फोन']),
        opt('Bank passbook', L('Bank passbook', 'బ్యాంక్ పాస్‌బుక్', 'बैंक पासबुक'), ['passbook', 'bank']),
        opt('Property tax demand notice', L('Property tax notice', 'ఇంటి పన్ను నోటీసు', 'संपत्ति कर नोटिस'), ['property tax', 'house tax', 'ఇంటి పన్ను', 'हाउस टैक्स']),
      ],
    },
    IPC_DECLARATION,
  ],
  next_steps: MEESEVA_STEPS,
}

const DEATH_CERTIFICATE: FormTemplate = {
  key: 'death-certificate',
  title: L('Death certificate', 'మరణ ధృవీకరణ పత్రం', 'मृत्यु प्रमाण पत्र'),
  summary: L('MeeSeva / CDMA application for copies of a registered death.', 'నమోదైన మరణానికి మీసేవ / CDMA ధృవీకరణ పత్రం దరఖాస్తు.', 'दर्ज मृत्यु के प्रमाण पत्र के लिए मीसेवा / CDMA आवेदन।'),
  source_url: MEESEVA_URL,
  official_form_name: 'Application for Death Certificate (MeeSeva / C&DMA) — write in capital letters',
  sections: [
    { id: 'deceased', labels: L('1–5. The person who passed away', '1–5. మరణించిన వ్యక్తి', '1–5. दिवंगत व्यक्ति') },
    { id: 'place', labels: L('6. Place of death', '6. మరణించిన స్థలం', '6. मृत्यु का स्थान') },
    { id: 'delivery', labels: L('7–8. Copies and delivery', '7–8. కాపీలు, డెలివరీ', '7–8. प्रतियाँ और डिलीवरी') },
    { id: 'applicant', labels: L('Applicant', 'దరఖాస్తుదారు', 'आवेदक') },
  ],
  fields: [
    {
      id: 'circle_locality',
      section: 'deceased',
      kind: 'text',
      labels: L('Circle / Locality', 'సర్కిల్ / ప్రాంతం', 'सर्कल / इलाका'),
      questions: L("I'm sorry for your loss. We'll go slowly. First, which municipal circle or locality was the death registered in?", 'మీ నష్టానికి చింతిస్తున్నాను. నెమ్మదిగా చేద్దాం. ముందుగా, మరణం ఏ మున్సిపల్ సర్కిల్ లేదా ప్రాంతంలో నమోదైంది?', 'आपके दुख के लिए मुझे खेद है। हम धीरे-धीरे करेंगे। पहले, मृत्यु किस नगर सर्कल या इलाके में दर्ज हुई थी?'),
      why: L('The certificate is issued only from the death records of that municipality or panchayat.', 'ఆ మున్సిపాలిటీ లేదా పంచాయతీ మరణ రికార్డుల నుంచే సర్టిఫికెట్ ఇస్తారు.', 'प्रमाण पत्र उसी नगरपालिका या पंचायत के मृत्यु रिकॉर्ड से जारी होता है।'),
      maxLength: 60,
    },
    {
      ...dateOfBirth({ id: 'date_of_death', section: 'deceased', confirm: true }),
      labels: L('1. Date of death', '1. మరణించిన తేదీ', '1. मृत्यु की तारीख'),
      questions: L('What was the date of death?', 'మరణించిన తేదీ ఏది?', 'मृत्यु की तारीख क्या थी?'),
      why: L('The office searches the death register by this date.', 'కార్యాలయం ఈ తేదీతో మరణ రిజిస్టర్‌లో వెతుకుతుంది.', 'कार्यालय इसी तारीख से मृत्यु रजिस्टर में खोजता है।'),
      example: L('3 March 2024', '3 మార్చి 2024', '3 मार्च 2024'),
    },
    fullName({
      id: 'deceased_name',
      section: 'deceased',
      labels: L('2. Name of the deceased', '2. మరణించిన వారి పేరు', '2. दिवंगत का नाम'),
      questions: L('What was their full name?', 'వారి పూర్తి పేరు ఏమిటి?', 'उनका पूरा नाम क्या था?'),
      why: L('The name must match the death register exactly.', 'పేరు మరణ రిజిస్టర్‌తో సరిగ్గా సరిపోవాలి.', 'नाम मृत्यु रजिस्टर से बिल्कुल मेल खाना चाहिए।'),
    }),
    { ...GENDER('deceased_gender', L('3. Sex of the deceased', '3. మరణించిన వారి లింగం', '3. दिवंगत का लिंग')), section: 'deceased', questions: L('Were they male or female?', 'వారు పురుషుడా, స్త్రీనా?', 'वे पुरुष थे या महिला?') },
    fullName({ id: 'deceased_father', section: 'deceased', labels: L('4. Name of the father of the deceased', '4. మరణించిన వారి తండ్రి పేరు', '4. दिवंगत के पिता का नाम'), questions: L("What was their father's name?", 'వారి తండ్రి పేరు ఏమిటి?', 'उनके पिता का नाम क्या था?') }),
    fullName({ id: 'deceased_mother', section: 'deceased', labels: L('5. Name of the mother', '5. తల్లి పేరు', '5. माता का नाम'), questions: L("And their mother's name?", 'వారి తల్లి పేరు?', 'और उनकी माता का नाम?') }),
    {
      id: 'place_type',
      section: 'place',
      kind: 'choice',
      labels: L('6. Place of death', '6. మరణించిన స్థలం', '6. मृत्यु का स्थान'),
      questions: L('Where did the death happen — in a hospital, at home, or somewhere else?', 'మరణం ఎక్కడ జరిగింది — ఆసుపత్రిలో, ఇంట్లో, లేక వేరే చోట?', 'मृत्यु कहाँ हुई — अस्पताल में, घर पर, या कहीं और?'),
      options: [
        opt('Hospital', L('Hospital / institution', 'ఆసుపత్రి / సంస్థ', 'अस्पताल / संस्था'), ['hospital', 'clinic', 'nursing home', 'ఆసుపత్రి', 'హాస్పిటల్', 'अस्पताल']),
        opt('House', L('At home', 'ఇంట్లో', 'घर पर'), ['home', 'house', 'ఇంట్లో', 'ఇల్లు', 'घर']),
        opt('Other', L('Other place', 'వేరే చోట', 'कहीं और'), ['other', 'road', 'accident', 'వేరే', 'और', 'रास्ते']),
      ],
    },
    { id: 'hospital_name', section: 'place', kind: 'text', when: { field: 'place_type', equals: 'Hospital' }, labels: L('a) Hospital / institution name', 'a) ఆసుపత్రి / సంస్థ పేరు', 'a) अस्पताल / संस्था का नाम'), questions: L('What is the name of the hospital, and which town?', 'ఆసుపత్రి పేరు, ఏ ఊరు?', 'अस्पताल का नाम और कौन सा शहर?'), maxLength: 100 },
    { id: 'house_address', section: 'place', kind: 'text', when: { field: 'place_type', equals: 'House' }, labels: L('b) House address', 'b) ఇంటి చిరునామా', 'b) घर का पता'), questions: L('What is the address of the house?', 'ఆ ఇంటి చిరునామా ఏమిటి?', 'उस घर का पता क्या है?'), maxLength: 150 },
    { id: 'other_place', section: 'place', kind: 'text', when: { field: 'place_type', equals: 'Other' }, labels: L('c) Other place (location)', 'c) వేరే చోటు (ప్రదేశం)', 'c) अन्य स्थान'), questions: L('Where exactly did it happen?', 'సరిగ్గా ఎక్కడ జరిగింది?', 'ठीक कहाँ हुआ था?'), maxLength: 150 },
    { id: 'copies', section: 'delivery', kind: 'number', maxLength: 2, labels: L('7. Number of copies required', '7. కావలసిన కాపీలు', '7. आवश्यक प्रतियाँ'), questions: L('How many copies do you need?', 'ఎన్ని కాపీలు కావాలి?', 'कितनी प्रतियाँ चाहिए?'), why: L('Banks, insurance and property transfers each usually keep one copy.', 'బ్యాంక్, బీమా, ఆస్తి బదిలీలకు ఒక్కోటి కాపీ తీసుకుంటారు.', 'बैंक, बीमा और संपत्ति हस्तांतरण में आमतौर पर एक-एक प्रति ली जाती है।'), example: L('3', '3', '3') },
    { id: 'courier', section: 'delivery', kind: 'yesno', labels: L('8a. Send the certificate by courier', '8a. కొరియర్ ద్వారా పంపాలా', '8a. कूरियर से भेजें'), questions: L('Do you want the certificate sent by courier? Say yes or no.', 'సర్టిఫికెట్‌ను కొరియర్‌లో పంపాలా? అవును లేదా కాదు అనండి.', 'क्या प्रमाण पत्र कूरियर से भेजना है? हाँ या नहीं कहिए।') },
    { id: 'courier_address', section: 'delivery', kind: 'text', when: { field: 'courier', equals: 'Yes' }, labels: L('8b. Courier name and address with PIN', '8b. కొరియర్ పేరు, చిరునామా, పిన్', '8b. कूरियर नाम और पता, पिन सहित'), questions: L('To whom and where should it be sent? Tell the name, full address and PIN code.', 'ఎవరికి, ఎక్కడికి పంపాలి? పేరు, పూర్తి చిరునామా, పిన్ కోడ్ చెప్పండి.', 'किसे और कहाँ भेजना है? नाम, पूरा पता और पिन कोड बताइए।'), maxLength: 200 },
    fullName({ id: 'applicant_name', section: 'applicant', labels: L('Applicant name', 'దరఖాస్తుదారు పేరు', 'आवेदक का नाम'), questions: L('Now about you. What is your full name?', 'ఇప్పుడు మీ గురించి. మీ పూర్తి పేరు ఏమిటి?', 'अब आपके बारे में। आपका पूरा नाम क्या है?') }),
    address({ id: 'applicant_address', section: 'applicant', labels: L('Applicant address', 'దరఖాస్తుదారు చిరునామా', 'आवेदक का पता') }),
    mobile({ section: 'applicant', labels: L('Telephone / mobile number', 'ఫోన్ / మొబైల్ నంబర్', 'फ़ोन / मोबाइल नंबर') }),
  ],
  next_steps: {
    en: [
      'Take this PDF to a MeeSeva centre, or apply on the MeeSeva portal / CDMA citizen login (the form is not needed when you apply online yourself).',
      'The certificate is issued only if the death is registered in the municipality / panchayat death records. If it was never registered, ask about late death registration.',
      'Pay the fee only at the counter and keep the receipt.',
    ],
    te: [
      'ఈ PDFను మీసేవ కేంద్రానికి తీసుకెళ్లండి, లేదా మీసేవ పోర్టల్ / CDMA సిటిజన్ లాగిన్‌లో దరఖాస్తు చేయండి (మీరే ఆన్‌లైన్‌లో చేస్తే ఫారమ్ అవసరం లేదు).',
      'మున్సిపాలిటీ / పంచాయతీ మరణ రికార్డుల్లో నమోదై ఉంటేనే సర్టిఫికెట్ ఇస్తారు. నమోదు కాకపోతే ఆలస్య మరణ నమోదు గురించి అడగండి.',
      'ఫీజు కౌంటర్‌లో మాత్రమే చెల్లించి రసీదు ఉంచుకోండి.',
    ],
    hi: [
      'यह PDF मीसेवा केंद्र पर ले जाएँ, या मीसेवा पोर्टल / CDMA सिटिज़न लॉगिन पर आवेदन करें (खुद ऑनलाइन करने पर फ़ॉर्म ज़रूरी नहीं)।',
      'प्रमाण पत्र तभी मिलता है जब मृत्यु नगरपालिका / पंचायत के रिकॉर्ड में दर्ज हो। दर्ज न हो तो देर से मृत्यु पंजीकरण के बारे में पूछें।',
      'शुल्क सिर्फ़ काउंटर पर दें और रसीद रखें।',
    ],
  },
}

// ---------------------------------------------------------------------------
// PAN — Form No. 93 (Income-tax Rules, 2026, rule 158), replaces Form 49A from 1 April 2026
// ---------------------------------------------------------------------------

const PAN_FORM_93: FormTemplate = {
  key: 'pan-card',
  title: L('PAN card (Form 93)', 'పాన్ కార్డ్ (ఫారం 93)', 'पैन कार्ड (फ़ॉर्म 93)'),
  summary: L('New PAN for an Indian citizen — Form 93, which replaced Form 49A in April 2026.', 'భారత పౌరులకు కొత్త PAN — ఏప్రిల్ 2026 నుంచి 49A స్థానంలో ఫారం 93.', 'भारतीय नागरिक के लिए नया PAN — अप्रैल 2026 से 49A की जगह फ़ॉर्म 93।'),
  source_url: 'https://www.incometaxindia.gov.in/en/pan',
  official_form_name: 'Form No. 93 [See rule 158] — Application for Allotment of Permanent Account Number (Individual, citizen of India)',
  sections: [
    { id: 'a', labels: L('Part A — Personal information', 'భాగం A — వ్యక్తిగత సమాచారం', 'भाग A — व्यक्तिगत जानकारी') },
    { id: 'address', labels: L('5. Residence address', '5. నివాస చిరునామా', '5. निवास का पता') },
    { id: 'contact', labels: L('7–10. Status and contact', '7–10. స్థితి, సంప్రదింపు', '7–10. स्थिति और संपर्क') },
    { id: 'b', labels: L('Part B — Source of income', 'భాగం B — ఆదాయ మూలం', 'भाग B — आय का स्रोत') },
    { id: 'c', labels: L('Part C — Parents', 'భాగం C — తల్లిదండ్రులు', 'भाग C — माता-पिता') },
    { id: 'd', labels: L('Part D — Assessing Officer', 'భాగం D — అసెసింగ్ ఆఫీసర్', 'भाग D — निर्धारण अधिकारी') },
    { id: 'g', labels: L('Part G — Documents and declaration', 'భాగం G — పత్రాలు, ప్రకటన', 'भाग G — दस्तावेज़ और घोषणा') },
  ],
  fields: [
    fullName({
      section: 'a',
      splitName: true,
      labels: L('1A. Name (first, middle, last — no initials)', '1A. పేరు (మొదటి, మధ్య, చివరి — ఇనీషియల్స్ లేకుండా)', '1A. नाम (पहला, मध्य, अंतिम — बिना इनिशियल)'),
      questions: L('What is your full name, with every initial written out in full? For example M. S. Kandaswamy becomes Madurai Somasundram Kandaswamy.', 'ఇనీషియల్స్ అన్నీ పూర్తిగా రాసి మీ పూర్తి పేరు చెప్పండి. ఉదా. M. S. Kandaswamy అంటే Madurai Somasundram Kandaswamy.', 'हर इनिशियल को पूरा लिखकर अपना पूरा नाम बताइए। जैसे M. S. Kandaswamy यानी Madurai Somasundram Kandaswamy।'),
      why: L('Form 93 does not allow abbreviations or titles like Shri, Smt or Dr in the name.', 'ఫారం 93లో పేరులో సంక్షిప్తాలు, శ్రీ / శ్రీమతి / డా. వంటివి అనుమతించరు.', 'फ़ॉर्म 93 में नाम में संक्षिप्त रूप या श्री, श्रीमती, डॉ जैसे शीर्षक नहीं चलते।'),
    }),
    fullName({
      id: 'aadhaar_name',
      section: 'a',
      labels: L('1B. Name as per Aadhaar', '1B. ఆధార్ ప్రకారం పేరు', '1B. आधार के अनुसार नाम'),
      questions: L('Now tell me your name exactly as printed on your Aadhaar card, even if it has initials.', 'ఇప్పుడు మీ ఆధార్ కార్డుపై ఉన్నట్లే పేరు చెప్పండి, ఇనీషియల్స్ ఉన్నా సరే.', 'अब अपना नाम ठीक वैसा बताइए जैसा आधार कार्ड पर छपा है, इनिशियल हों तो भी।'),
      why: L('Your PAN card will show your name exactly as it is written on your Aadhaar, so the two must match.', 'మీ ఆధార్‌లో ఉన్నట్లే PAN కార్డుపై మీ పేరు ముద్రిస్తారు, కాబట్టి రెండూ ఒకేలా ఉండాలి.', 'PAN कार्ड पर आपका नाम ठीक वैसा ही छपेगा जैसा आधार में लिखा है, इसलिए दोनों एक जैसे होने चाहिए।'),
    }),
    { ...GENDER('gender', L('2. Gender', '2. లింగం', '2. लिंग')), section: 'a', questions: L('What is your gender — male, female or transgender?', 'మీ లింగం — పురుషుడు, స్త్రీ, లేక ట్రాన్స్‌జెండర్?', 'आपका लिंग — पुरुष, महिला या ट्रांसजेंडर?') },
    dateOfBirth({ section: 'a', labels: L('3. Date of birth', '3. పుట్టిన తేదీ', '3. जन्म तिथि') }),
    {
      id: 'aadhaar_number',
      section: 'a',
      kind: 'aadhaar',
      confirm: true,
      labels: L('4. Aadhaar number', '4. ఆధార్ నంబర్', '4. आधार नंबर'),
      questions: L('Please tell me your 12-digit Aadhaar number, slowly.', 'దయచేసి మీ 12 అంకెల ఆధార్ నంబర్ నెమ్మదిగా చెప్పండి.', 'कृपया अपना 12 अंकों का आधार नंबर धीरे-धीरे बताइए।'),
      why: L('Aadhaar is mandatory on Form 93 for everyone who has one. We do not save it or send it to the AI. It goes only into your PDF.', 'ఆధార్ ఉన్న ప్రతి ఒక్కరికీ ఫారం 93లో ఇది తప్పనిసరి. దీన్ని మేము దాచము, AIకి పంపము. ఇది మీ PDFలో మాత్రమే వస్తుంది.', 'जिसके पास आधार है, उसके लिए फ़ॉर्म 93 में यह ज़रूरी है। हम इसे न सेव करते हैं, न AI को भेजते हैं। यह सिर्फ़ आपकी PDF में जाता है।'),
    },
    ...['pincode', 'post_office', 'village_town_city', 'street', 'house_no', 'district', 'state'].map((id) => addressField(id, { section: 'address' })),
    {
      id: 'residential_status',
      section: 'contact',
      kind: 'choice',
      labels: L('7. Residential status', '7. నివాస స్థితి', '7. आवासीय स्थिति'),
      questions: L('Do you live in India — a resident? Or are you a non-resident living abroad?', 'మీరు భారతదేశంలో నివసిస్తున్నారా — రెసిడెంట్? లేక విదేశాల్లో ఉండే నాన్-రెసిడెంటా?', 'क्या आप भारत में रहते हैं — रेज़िडेंट? या विदेश में रहने वाले नॉन-रेज़िडेंट हैं?'),
      options: [
        opt('Resident', L('Resident (I live in India)', 'రెసిడెంట్ (భారతదేశంలో ఉంటాను)', 'रेज़िडेंट (भारत में रहता/रहती हूँ)'), ['resident', 'india', 'here', 'yes', 'భారత', 'ఇక్కడే', 'भारत', 'यहीं']),
        opt('Non Resident', L('Non-resident (NRI)', 'నాన్-రెసిడెంట్ (NRI)', 'नॉन-रेज़िडेंट (NRI)'), ['nri', 'non resident', 'abroad', 'foreign', 'విదేశ', 'विदेश']),
        opt('Resident but Not ordinarily Resident', L('Resident but not ordinarily resident', 'రెసిడెంట్ కానీ సాధారణ నివాసి కాదు', 'रेज़िडेंट पर सामान्य निवासी नहीं'), ['rnor', 'not ordinarily']),
      ],
    },
    {
      id: 'passport_number',
      section: 'contact',
      kind: 'text',
      maxLength: 12,
      whenAny: [{ field: 'residential_status', equals: ['Non Resident', 'Resident but Not ordinarily Resident'] }],
      labels: L('8. Passport number', '8. పాస్‌పోర్ట్ నంబర్', '8. पासपोर्ट नंबर'),
      questions: L('What is your passport number?', 'మీ పాస్‌పోర్ట్ నంబర్ ఏమిటి?', 'आपका पासपोर्ट नंबर क्या है?'),
      why: L('Passport number is mandatory for non-residents on Form 93.', 'ఫారం 93లో నాన్-రెసిడెంట్లకు పాస్‌పోర్ట్ నంబర్ తప్పనిసరి.', 'फ़ॉर्म 93 में नॉन-रेज़िडेंट के लिए पासपोर्ट नंबर ज़रूरी है।'),
    },
    mobile({ section: 'contact', labels: L('10(i). Mobile number', '10(i). మొబైల్ నంబర్', '10(i). मोबाइल नंबर'), why: L('Mobile number is mandatory on Form 93. PAN status messages come here.', 'ఫారం 93లో మొబైల్ నంబర్ తప్పనిసరి. PAN స్టేటస్ సందేశాలు ఇక్కడికి వస్తాయి.', 'फ़ॉर्म 93 में मोबाइल नंबर ज़रूरी है। PAN की जानकारी इसी पर आती है।') }),
    email({ section: 'contact', optional: false, labels: L('10(ii). Email ID', '10(ii). ఈమెయిల్', '10(ii). ईमेल'), questions: L('What is your email address? It is required for PAN — your e-PAN is sent there.', 'మీ ఈమెయిల్ ఏమిటి? PANకు ఇది తప్పనిసరి — e-PAN అక్కడికే వస్తుంది.', 'आपका ईमेल क्या है? PAN के लिए यह ज़रूरी है — e-PAN वहीं आता है।') }),
    {
      id: 'income_sources',
      section: 'b',
      kind: 'multi',
      labels: L('11. Source of income', '11. ఆదాయ మూలం', '11. आय का स्रोत'),
      questions: L('Where does your income come from — salary, business, house rent, capital gains, other sources, or no income? You can say more than one.', 'మీ ఆదాయం ఎక్కడి నుంచి — జీతం, వ్యాపారం, ఇంటి అద్దె, క్యాపిటల్ గెయిన్స్, ఇతర, లేక ఆదాయం లేదు? ఒకటి కంటే ఎక్కువ చెప్పవచ్చు.', 'आपकी आय कहाँ से आती है — वेतन, व्यापार, मकान किराया, पूँजीगत लाभ, अन्य, या कोई आय नहीं? एक से ज़्यादा बता सकते हैं।'),
      options: [
        opt('Salary', L('Salary', 'జీతం', 'वेतन'), ['salary', 'job', 'జీతం', 'ఉద్యోగం', 'वेतन', 'तनख्वाह', 'नौकरी']),
        opt('Business/Profession', L('Business / profession', 'వ్యాపారం / వృత్తి', 'व्यापार / पेशा'), ['business', 'shop', 'profession', 'వ్యాపారం', 'షాప్', 'व्यापार', 'दुकान']),
        opt('House Property', L('House rent', 'ఇంటి అద్దె', 'मकान किराया'), ['rent', 'house property', 'అద్దె', 'किराया']),
        opt('Capital Gains', L('Capital gains', 'క్యాపిటల్ గెయిన్స్', 'पूँजीगत लाभ'), ['capital gains', 'shares', 'stocks', 'షేర్లు', 'शेयर']),
        opt('Other Sources', L('Other sources', 'ఇతర మూలాలు', 'अन्य स्रोत'), ['other', 'interest', 'farming', 'agriculture', 'వ్యవసాయం', 'खेती']),
        opt('No Income', L('No income', 'ఆదాయం లేదు', 'कोई आय नहीं'), ['no income', 'student', 'none', 'nothing', 'ఆదాయం లేదు', 'విద్యార్థి', 'कोई आय नहीं', 'छात्र']),
      ],
    },
    {
      id: 'single_parent',
      section: 'c',
      kind: 'yesno',
      labels: L('12. Mother / father is a single parent', '12. ఒంటరి తల్లి / తండ్రి', '12. एकल माता / पिता'),
      questions: L('Were you raised by a single parent — only mother or only father? Say yes or no. If a parent passed away or the parents separated, say no.', 'మిమ్మల్ని ఒంటరి తల్లి లేదా తండ్రి మాత్రమే పెంచారా? అవును లేదా కాదు అనండి. తల్లిదండ్రుల్లో ఒకరు చనిపోయినా, విడిపోయినా కాదు అనండి.', 'क्या आपको सिर्फ़ माँ या सिर्फ़ पिता ने पाला? हाँ या नहीं कहिए। अगर माता-पिता में से किसी की मृत्यु हुई या वे अलग हुए, तो नहीं कहिए।'),
      why: L('Form 93 needs both parents’ names, except for single-parent cases. Death, divorce or separation is not “single parent”.', 'ఒంటరి తల్లిదండ్రుల సందర్భం తప్ప, ఫారం 93లో ఇద్దరి పేర్లు కావాలి. మరణం, విడాకులు, విడిపోవడం "ఒంటరి" కాదు.', 'एकल अभिभावक को छोड़कर, फ़ॉर्म 93 में दोनों के नाम चाहिए। मृत्यु, तलाक या अलगाव "एकल" नहीं माना जाता।'),
    },
    {
      id: 'single_parent_who',
      section: 'c',
      kind: 'choice',
      when: { field: 'single_parent', equals: 'Yes' },
      labels: L('Single parent is', 'ఒంటరి తల్లి / తండ్రి ఎవరు', 'एकल अभिभावक कौन'),
      questions: L('Is that your mother or your father?', 'వారు మీ అమ్మా, నాన్నా?', 'वह आपकी माँ हैं या पिता?'),
      options: [
        opt('Mother', L('Mother', 'అమ్మ', 'माँ'), ['amma', 'mom', 'తల్లి', 'माता', 'मां']),
        opt('Father', L('Father', 'నాన్న', 'पिता'), ['nanna', 'dad', 'తండ్రి', 'पापा']),
      ],
    },
    fullName({
      id: 'father_name',
      section: 'c',
      splitName: true,
      whenAny: [{ field: 'single_parent', equals: 'No' }, { field: 'single_parent_who', equals: 'Father' }],
      labels: L("13. Father's name", '13. తండ్రి పేరు', '13. पिता का नाम'),
      questions: L("What is your father's full name?", 'మీ నాన్న పూర్తి పేరు ఏమిటి?', 'आपके पिता का पूरा नाम क्या है?'),
      why: L("Married women also give their father's name here, not the husband's.", 'పెళ్లయిన మహిళలు కూడా ఇక్కడ తండ్రి పేరే ఇవ్వాలి, భర్త పేరు కాదు.', 'विवाहित महिलाएँ भी यहाँ पिता का नाम देती हैं, पति का नहीं।'),
    }),
    fullName({
      id: 'mother_name',
      section: 'c',
      splitName: true,
      whenAny: [{ field: 'single_parent', equals: 'No' }, { field: 'single_parent_who', equals: 'Mother' }],
      labels: L("14. Mother's name", '14. తల్లి పేరు', '14. माता का नाम'),
      questions: L("What is your mother's full name?", 'మీ అమ్మ పూర్తి పేరు ఏమిటి?', 'आपकी माता का पूरा नाम क्या है?'),
    }),
    {
      id: 'card_parent',
      section: 'c',
      kind: 'choice',
      when: { field: 'single_parent', equals: 'No' },
      labels: L('15. Parent name printed on PAN card', '15. PAN కార్డుపై ముద్రించే తల్లి / తండ్రి పేరు', '15. PAN कार्ड पर छपने वाला अभिभावक नाम'),
      questions: L("Whose name should be printed on your PAN card — father's or mother's?", 'PAN కార్డుపై ఎవరి పేరు రావాలి — నాన్నదా, అమ్మదా?', 'PAN कार्ड पर किसका नाम छपे — पिता का या माता का?'),
      options: [
        opt('Father', L('Father', 'నాన్న', 'पिता'), ['nanna', 'dad', 'తండ్రి', 'पापा']),
        opt('Mother', L('Mother', 'అమ్మ', 'माँ'), ['amma', 'mom', 'తల్లి', 'माता', 'मां']),
      ],
    },
    {
      id: 'ao_code',
      section: 'd',
      kind: 'text',
      optional: true,
      maxLength: 30,
      labels: L('16. AO code (area code, AO type, range code, AO no.)', '16. AO కోడ్', '16. AO कोड'),
      questions: L('Do you know your AO code? It looks like HYD W 72 1. If not, say skip — the PAN centre can look it up for your PIN code.', 'మీ AO కోడ్ తెలుసా? ఇది HYD W 72 1 లా ఉంటుంది. తెలియకపోతే వదిలేయండి — PAN కేంద్రం మీ పిన్‌తో వెతుకుతుంది.', 'क्या आपको AO कोड पता है? यह HYD W 72 1 जैसा होता है। न पता हो तो छोड़ो कहिए — PAN केंद्र आपके पिन से ढूँढ देगा।'),
      why: L('The Assessing Officer code is your tax office. It is listed on the UTIITSL and Protean websites by city and area.', 'అసెసింగ్ ఆఫీసర్ కోడ్ అంటే మీ పన్ను కార్యాలయం. UTIITSL, Protean వెబ్‌సైట్లలో నగరం, ప్రాంతం వారీగా ఉంటుంది.', 'AO कोड आपका कर कार्यालय है। यह UTIITSL और Protean वेबसाइट पर शहर और इलाके के हिसाब से मिलता है।'),
    },
    {
      ...proofField('poi_document', L('23(i). Proof of identity', '23(i). గుర్తింపు రుజువు', '23(i). पहचान का प्रमाण'), ID_DOCS,
        L('Annexure A-1 of Form 93.', 'ఫారం 93 అనుబంధం A-1.', 'फ़ॉर्म 93 का अनुलग्नक A-1।')),
      section: 'g',
    },
    {
      ...proofField('poa_document', L('23(ii). Proof of address', '23(ii). చిరునామా రుజువు', '23(ii). पते का प्रमाण'), ID_DOCS,
        L('Annexure A-2 of Form 93. It must show the residence address you gave.', 'ఫారం 93 అనుబంధం A-2. మీరు చెప్పిన చిరునామా దానిలో ఉండాలి.', 'फ़ॉर्म 93 का अनुलग्नक A-2। इसमें आपका बताया पता होना चाहिए।')),
      section: 'g',
    },
    {
      ...proofField('dob_document', L('23(iii). Proof of date of birth', '23(iii). పుట్టిన తేదీ రుజువు', '23(iii). जन्म तिथि का प्रमाण'), DOB_DOCS,
        L('Annexure A-3 of Form 93.', 'ఫారం 93 అనుబంధం A-3.', 'फ़ॉर्म 93 का अनुलग्नक A-3।')),
      section: 'g',
    },
    {
      id: 'declaration',
      section: 'g',
      kind: 'consent',
      labels: L('Verification and declaration', 'ధృవీకరణ, ప్రకటన', 'सत्यापन और घोषणा'),
      questions: L(
        'Last step. Do you declare that this is true, and that you do NOT already have a PAN? Having two PANs is against the law. Say yes to agree.',
        'చివరి దశ. ఇది నిజమని, మీకు ఇప్పటికే PAN లేదని ప్రకటిస్తున్నారా? రెండు PANలు ఉండటం చట్టవిరుద్ధం. అంగీకరిస్తే అవును అనండి.',
        'आख़िरी चरण। क्या आप घोषणा करते हैं कि यह सही है, और आपके पास पहले से PAN नहीं है? दो PAN रखना कानून के ख़िलाफ़ है। सहमत हों तो हाँ कहिए।',
      ),
      why: L('Form 93 says the applicant does not possess a PAN and faces legal consequences under the Income-tax Act, 2025 if this is wrong.', 'దరఖాస్తుదారునికి PAN లేదని, తప్పైతే ఆదాయపు పన్ను చట్టం 2025 ప్రకారం చర్యలు ఉంటాయని ఫారం 93లో ఉంది.', 'फ़ॉर्म 93 के अनुसार आवेदक के पास PAN नहीं है, और गलत होने पर आयकर अधिनियम 2025 के तहत कार्रवाई होती है।'),
    },
  ],
  next_steps: {
    en: [
      'Apply online at Protean (tinpan.proteantech.in) or UTIITSL (utiitsl.com), or take this PDF to a PAN centre. If your Aadhaar is linked to your mobile, check the free Instant e-PAN option on the Income Tax e-filing portal first.',
      'Use two recent colour photos (4.5 cm × 3.5 cm, white background). Sign or put your left thumb across the left photo only.',
      'Write in BLOCK LETTERS, in English, one letter per box.',
      'Attach proof of identity (A-1), address (A-2) and date of birth (A-3). Minors and NRIs also need a Representative Assessee (Part E) — the centre will help.',
    ],
    te: [
      'Protean (tinpan.proteantech.in) లేదా UTIITSL (utiitsl.com)లో ఆన్‌లైన్‌లో దరఖాస్తు చేయండి, లేదా ఈ PDFను PAN కేంద్రానికి తీసుకెళ్లండి. మీ ఆధార్ మొబైల్‌కు లింక్ అయి ఉంటే, ముందుగా ఆదాయపు పన్ను ఈ-ఫైలింగ్ పోర్టల్‌లో ఉచిత Instant e-PAN చూడండి.',
      'రెండు తాజా కలర్ ఫోటోలు (4.5 × 3.5 సెం.మీ, తెల్ల నేపథ్యం). ఎడమ ఫోటో మీదుగా మాత్రమే సంతకం / ఎడమ బొటనవేలి ముద్ర వేయండి.',
      'ఇంగ్లీష్ పెద్ద అక్షరాల్లో, ఒక్కో బాక్స్‌లో ఒక్క అక్షరం రాయండి.',
      'గుర్తింపు (A-1), చిరునామా (A-2), పుట్టిన తేదీ (A-3) రుజువులు జతచేయండి. మైనర్లు, NRIలకు ప్రతినిధి (భాగం E) కూడా కావాలి — కేంద్రం సహాయం చేస్తుంది.',
    ],
    hi: [
      'Protean (tinpan.proteantech.in) या UTIITSL (utiitsl.com) पर ऑनलाइन आवेदन करें, या यह PDF PAN केंद्र पर ले जाएँ। अगर आधार मोबाइल से जुड़ा है, तो पहले आयकर ई-फ़ाइलिंग पोर्टल पर मुफ़्त Instant e-PAN देखें।',
      'दो ताज़ा रंगीन फ़ोटो (4.5 × 3.5 सेमी, सफ़ेद पृष्ठभूमि)। सिर्फ़ बाईं फ़ोटो के आर-पार हस्ताक्षर / बाएँ अंगूठे का निशान लगाएँ।',
      'अंग्रेज़ी के बड़े अक्षरों में, हर खाने में एक अक्षर लिखें।',
      'पहचान (A-1), पता (A-2) और जन्म तिथि (A-3) के प्रमाण लगाएँ। नाबालिग और NRI के लिए प्रतिनिधि (भाग E) भी चाहिए — केंद्र मदद करेगा।',
    ],
  },
}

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
  PAN_FORM_93,
  INCOME_CERTIFICATE,
  CASTE_CERTIFICATE,
  RESIDENCE_CERTIFICATE,
  DEATH_CERTIFICATE,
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
  'form-93': 'pan-card',
  income: 'income-certificate',
  caste: 'caste-certificate',
  community: 'caste-certificate',
  residence: 'residence-certificate',
  death: 'death-certificate',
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
  'income-certificate': ['income certificate', 'income proof certificate', 'ఆదాయ ధృవీకరణ', 'ఆదాయ సర్టిఫికెట్', 'ఇన్‌కమ్ సర్టిఫికెట్', 'ఇన్కమ్ సర్టిఫికెట్', 'आय प्रमाण', 'इनकम सर्टिफिकेट'],
  'caste-certificate': ['caste certificate', 'community certificate', 'sc certificate', 'st certificate', 'bc certificate', 'కుల ధృవీకరణ', 'కుల సర్టిఫికెట్', 'క్యాస్ట్ సర్టిఫికెట్', 'जाति प्रमाण', 'कास्ट सर्टिफिकेट'],
  'residence-certificate': ['residence certificate', 'residential certificate', 'domicile', 'నివాస ధృవీకరణ', 'రెసిడెన్స్ సర్టిఫికెట్', 'निवास प्रमाण', 'मूल निवास', 'रेजिडेंस सर्टिफिकेट'],
  'death-certificate': ['death certificate', 'మరణ ధృవీకరణ', 'మరణ సర్టిఫికెట్', 'డెత్ సర్టిఫికెట్', 'मृत्यु प्रमाण', 'डेथ सर्टिफिकेट'],
  'aadhaar-card': ['aadhaar', 'aadhar', 'adhar', 'uidai', 'ఆధార్', 'ఆధార', 'आधार'],
  'pan-card': ['pan card', 'pan application', 'permanent account number', 'form 93', 'పాన్ కార్డ్', 'పాన్ కార్డు', 'ప్యాన్', 'पैन कार्ड', 'पैन', 'पान कार्ड'],
  passport: ['passport', 'పాస్‌పోర్ట్', 'పాస్పోర్ట్', 'पासपोर्ट'],
  'learning-driving-licence': ['driving licence', 'driving license', 'learner licence', 'learner license', 'learning licence', 'llr', 'డ్రైవింగ్', 'లెర్నర్', 'లైసెన్స్', 'ड्राइविंग', 'लर्नर', 'लाइसेंस'],
  scholarship: ['scholarship', 'nsp', 'స్కాలర్‌షిప్', 'స్కాలర్షిప్', 'ఉపకార వేతనం', 'छात्रवृत्ति', 'स्कॉलरशिप'],
  'bank-account': ['bank account', 'savings account', 'open account', 'బ్యాంక్ ఖాతా', 'బ్యాంకు ఖాతా', 'బ్యాంక్ అకౌంట్', 'बैंक खाता', 'बैंक अकाउंट'],
  'gst-registration': ['gst', 'జీఎస్టీ', 'जीएसटी'],
}

const APPLY_WORDS = /\b(apply|applying|application|fill|card|filling|form|register|registration|enrol|enroll|get|make|need|want|new|update|change|correct|help|start|open|kavali|kaavali|kavalandi|kavali andi|chahiye|chaiye|chahie|banwana|banvana|bharna|cheyali)\b|దరఖాస్తు|అప్లై|నింప|కావాలి|కొత్త|మార్చ|అప్‌డేట్|సహాయం|ఫారమ్|ఫారం|आवेदन|अप्लाई|भर|चाहिए|बनवा|नया|बदल|अपडेट|मदद|फ़ॉर्म|फॉर्म/iu

/** Detects "I want to apply for Aadhaar" style requests. Returns a template key or null. */
/**
 * Speech-to-text and quick typing spell form names many ways: "Adar", "Adhar", "Aadhar",
 * "pass port", "pen card". Rewrite them to the names the triggers know.
 */
export function normalizeFormNames(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/\b(?:a{1,2}[dt]h?a{1,2}r{1,2}|aadhaar|adhaar|aadhaar|aadar|aadaar|adaar)(?:a)?\b/g, 'aadhaar')
    .replace(/\bpass ?po(?:r)?t\b|\bpasport\b/g, 'passport')
    .replace(/\b(?:pen|pann|paan|pan|fan|pain|pun|ban)[\s-]+(?:card|cut|kard|cart|caught|guard|kart)\b/g, 'pan card')
    .replace(/\bscholar ship\b|\bscholorship\b|\bscolarship\b/g, 'scholarship')
    .replace(/\blicen[cs]e?\b|\blisence\b|\blicens\b/g, 'licence')
    .replace(/\bcast certificate\b/g, 'caste certificate')
    // Indian-English speech engines often hear "Aadhaar card" as "other card" / "other cut"
    .replace(/\b(?:other|odder|adder|order|aadhaar)[\s-]+(?:card|cut|kard|cart|caught|guard)\b/g, 'aadhaar card')
    // "fill" heard as "fall" / "feel" / "full" right next to a form name
    .replace(/\b(aadhaar card|aadhaar|passport|pan card|certificate|form)[\s-]+(?:fall|feel|full|phil|fil)\b/g, '$1 fill')
}

/** The form a message talks about, even without "apply" words ("Aadhaar card fill"). */
export function mentionedForm(text: string): string | null {
  const value = normalizeFormNames(text)
  for (const [key, triggers] of Object.entries(FORM_TRIGGERS)) {
    if (triggers.some((t) => value.includes(t))) return key
  }
  return null
}

export function detectFormRequest(text: string): string | null {
  const value = normalizeFormNames(text)
  if (!APPLY_WORDS.test(value)) return null
  // Questions *about* a form ("what is the passport fee?") are not requests to fill it.
  if (/\b(fee|fees|cost|price|how much|how long|status|track|when will)\b|ఫీజు|ఎంత|ధర|शुल्क|फीस|कितना|कितने/iu.test(value)) return null
  const isQuestion = /^\s*(what|which|how|when|where|why|who|is|are|can|does|do)\b/.test(value) || value.trim().endsWith('?')
  const strongAsk = /\b(apply|fill|help me|start|i want|i need|want to|need to|make my|get my|get a|update my|change my|correct my|kavali|kaavali|chahiye|chaiye|banwana|bharna)\b|దరఖాస్తు చేయ|నింపాలి|కావాలి|సహాయం చేయ|आवेदन कर|भरना|चाहिए|बनवाना|मदद कर/iu.test(value)
  if (isQuestion && !strongAsk) return null
  for (const [key, triggers] of Object.entries(FORM_TRIGGERS)) {
    if (triggers.some((t) => value.includes(t))) return key
  }
  return null
}
