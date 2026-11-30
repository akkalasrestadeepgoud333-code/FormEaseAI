import type { Lang, Localized } from './types'

export const LANGS: Lang[] = ['en', 'te', 'hi']

export function toLang(value: string | undefined | null): Lang {
  const v = (value ?? '').toLowerCase()
  if (v.startsWith('te') || v.includes('telugu') || v.includes('తెలుగు')) return 'te'
  if (v.startsWith('hi') || v.includes('hindi') || v.includes('हिन्दी') || v.includes('हिंदी')) return 'hi'
  return 'en'
}

export function langName(lang: Lang): 'English' | 'Telugu' | 'Hindi' {
  return lang === 'te' ? 'Telugu' : lang === 'hi' ? 'Hindi' : 'English'
}

export function L(en: string, te: string, hi: string): Localized {
  return { en, te, hi }
}

export function pick(text: Partial<Localized> | undefined, lang: Lang): string {
  if (!text) return ''
  return text[lang] || text.en || text.te || text.hi || ''
}

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_m, key: string) => String(vars[key] ?? ''))
}

/** All fixed sentences the agent speaks. Every entry exists in all three languages. */
export const PHRASES = {
  askGeneric: L('Please tell me your {label}.', 'దయచేసి మీ {label} చెప్పండి.', 'कृपया अपना {label} बताइए।'),
  choiceHint: L('You can say: {options}.', 'మీరు ఇలా చెప్పవచ్చు: {options}.', 'आप कह सकते हैं: {options}।'),
  optionalHint: L("If you don't have it, say \"skip\".", 'మీ దగ్గర లేకపోతే "వదిలేయి" అని చెప్పండి.', 'अगर आपके पास नहीं है, तो "छोड़ो" कहिए।'),
  or: L('or', 'లేదా', 'या'),
  noted: L('Got it — {label}: {value}.', 'సరే — {label}: {value}.', 'ठीक है — {label}: {value}।'),
  notedShort: L('Okay — {value}.', 'సరే — {value}.', 'ठीक है — {value}।'),
  changeHint: L('Say "change" if that is wrong.', 'తప్పైతే "మార్చు" అని చెప్పండి.', 'गलत हो तो "बदलो" कहिए।'),
  skipped: L('Okay, I left {label} empty.', 'సరే, {label} ఖాళీగా వదిలేశాను.', 'ठीक है, {label} खाली छोड़ दिया।'),
  cannotSkip: L(
    '{label} is required for this form, so I need it.',
    'ఈ ఫారమ్‌కు {label} తప్పనిసరి, కాబట్టి అది కావాలి.',
    'इस फ़ॉर्म के लिए {label} ज़रूरी है, इसलिए यह चाहिए।',
  ),
  whyFallback: L(
    'The official {form} form asks for {label}, so I need it to fill your form correctly.',
    'అధికారిక {form} ఫారమ్‌లో {label} అడుగుతారు, అందుకే సరిగ్గా నింపడానికి అది కావాలి.',
    'आधिकारिक {form} फ़ॉर्म में {label} पूछा जाता है, इसलिए सही भरने के लिए यह चाहिए।',
  ),
  example: L('For example: {example}.', 'ఉదాహరణకు: {example}.', 'उदाहरण: {example}।'),
  backTo: L("Sure, let's change {label}.", 'సరే, {label} మార్చుదాం.', 'ठीक है, {label} बदलते हैं।'),
  backToValue: L("Sure, let's change {label}. Right now it is {value}.", 'సరే, {label} మార్చుదాం. ఇప్పుడు ఇది {value}.', 'ठीक है, {label} बदलते हैं। अभी यह {value} है।'),
  backToFirst: L("Okay, let's go back to the first question.", 'సరే, మొదటి ప్రశ్నకు వెళ్దాం.', 'ठीक है, पहले सवाल पर चलते हैं।'),
  whichToChange: L('Which detail do you want to change? Say its name, for example "mobile number".', 'ఏ వివరం మార్చాలి? దాని పేరు చెప్పండి, ఉదా: "మొబైల్ నంబర్".', 'कौन सी जानकारी बदलनी है? उसका नाम बोलिए, जैसे "मोबाइल नंबर"।'),
  nothingToGoBack: L('This is the first question.', 'ఇది మొదటి ప్రశ్న.', 'यह पहला सवाल है।'),
  start: L(
    "Let's fill your {form} form together. I will ask one question at a time. You can speak or type. Say \"why\" to know why I ask, \"skip\" for optional questions, and \"go back\" to fix an answer.",
    'మీ {form} ఫారమ్‌ను కలిసి నింపుదాం. నేను ఒక్కో ప్రశ్న అడుగుతాను. మీరు మాట్లాడవచ్చు లేదా టైప్ చేయవచ్చు. ఎందుకు అడుగుతున్నానో తెలుసుకోవాలంటే "ఎందుకు" అనండి, ఐచ్ఛిక ప్రశ్నలకు "వదిలేయి", సమాధానం మార్చాలంటే "వెనక్కి" అనండి.',
    'आइए आपका {form} फ़ॉर्म साथ में भरें। मैं एक-एक सवाल पूछूँगा। आप बोल सकते हैं या टाइप कर सकते हैं। मैं क्यों पूछ रहा हूँ जानने के लिए "क्यों" कहिए, वैकल्पिक सवालों के लिए "छोड़ो", और जवाब बदलने के लिए "पीछे" कहिए।',
  ),
  review: L(
    'Wonderful, all questions are done! Please check your details on the screen. If anything is wrong, say "change" and the field name. When everything looks right, tick the consent box and download your PDF.',
    'చాలా బాగుంది, అన్ని ప్రశ్నలు పూర్తయ్యాయి! స్క్రీన్‌పై మీ వివరాలు ఒకసారి చూడండి. ఏదైనా తప్పు ఉంటే "మార్చు" అని ఆ వివరం పేరు చెప్పండి. అన్నీ సరిగ్గా ఉంటే, అంగీకారం బాక్స్ టిక్ చేసి PDF డౌన్‌లోడ్ చేయండి.',
    'बहुत बढ़िया, सारे सवाल पूरे हो गए! कृपया स्क्रीन पर अपनी जानकारी जाँच लें। कुछ गलत हो तो "बदलो" और उस जानकारी का नाम कहिए। सब सही हो तो सहमति बॉक्स पर टिक करके PDF डाउनलोड करें।',
  ),
  exit: L(
    'Okay. Your answers are saved on this device, so you can continue later.',
    'సరే. మీ సమాధానాలు ఈ పరికరంలో సేవ్ అయ్యాయి, తర్వాత కొనసాగించవచ్చు.',
    'ठीक है। आपके जवाब इस डिवाइस पर सेव हैं, आप बाद में जारी रख सकते हैं।',
  ),
  didNotCatch: L(
    "Sorry, I didn't catch that.",
    'క్షమించండి, నాకు అర్థం కాలేదు.',
    'माफ़ कीजिए, मैं समझ नहीं पाया।',
  ),
  offerTyping: L(
    'If speaking is hard, you can also type the answer or tap an option.',
    'మాట్లాడటం కష్టంగా ఉంటే, టైప్ చేయవచ్చు లేదా ఒక ఎంపికను నొక్కవచ్చు.',
    'बोलना मुश्किल हो तो आप जवाब टाइप कर सकते हैं या कोई विकल्प दबा सकते हैं।',
  ),
  didYouMean: L(
    'Putting it together with what you said before: {value}. Is that right? Say yes or no.',
    'మీరు ముందు చెప్పినదానితో కలిపితే: {value}. ఇది సరైనదేనా? అవును లేదా కాదు అనండి.',
    'आपने पहले जो बताया उसके साथ जोड़कर: {value}। क्या यह सही है? हाँ या नहीं कहिए।',
  ),
  nameCheck: L(
    'I wrote the name as {value}. Is the spelling right? Say yes — or spell it letter by letter, or type it below.',
    'పేరును {value} అని రాశాను. స్పెల్లింగ్ సరైనదేనా? అవును అనండి — లేదా అక్షరం అక్షరం చెప్పండి, లేదా కింద టైప్ చేయండి.',
    'मैंने नाम {value} लिखा है। क्या स्पेलिंग सही है? हाँ कहिए — या अक्षर-अक्षर बोलिए, या नीचे टाइप कीजिए।',
  ),
  spellName: L(
    'Okay. Please spell it letter by letter — like S R E S T A — or type it in the box.',
    'సరే. దయచేసి అక్షరం అక్షరం చెప్పండి — ఉదా. S R E S T A — లేదా బాక్స్‌లో టైప్ చేయండి.',
    'ठीक है। कृपया अक्षर-अक्षर बोलिए — जैसे S R E S T A — या बॉक्स में टाइप कीजिए।',
  ),
  sayFullNumber: L(
    'Please say the full number once more, slowly in small groups — like 630 322 2296 — or type it in the box.',
    'దయచేసి పూర్తి నంబర్ మళ్ళీ ఒకసారి, చిన్న గుంపులుగా నెమ్మదిగా చెప్పండి — ఉదా. 630 322 2296 — లేదా బాక్స్‌లో టైప్ చేయండి.',
    'कृपया पूरा नंबर एक बार फिर, छोटे-छोटे हिस्सों में धीरे बोलिए — जैसे 630 322 2296 — या बॉक्स में टाइप कीजिए।',
  ),
  pinFound: L(
    'PIN {pin} is in {district} district, {state}.',
    'పిన్ {pin} — {district} జిల్లా, {state}.',
    'पिन {pin} — {district} ज़िला, {state}।',
  ),
  sideQuestionBack: L("Now, back to the form.", 'ఇప్పుడు ఫారమ్‌కి తిరిగి వద్దాం.', 'अब फ़ॉर्म पर वापस आते हैं।'),
  progress: L('Question {n} of {total}.', '{total} లో {n}వ ప్రశ్న.', '{total} में से सवाल {n}।'),
} satisfies Record<string, Localized>

export type PhraseKey = keyof typeof PHRASES

export function say(key: PhraseKey, lang: Lang, vars: Record<string, string | number> = {}): string {
  return fill(PHRASES[key][lang], vars)
}

/** Error messages for each validation error type. */
export const ERRORS: Record<string, Localized> = {
  empty: L("I didn't get an answer.", 'నాకు సమాధానం రాలేదు.', 'मुझे जवाब नहीं मिला।'),
  name_digits: L('A name should not have numbers.', 'పేరులో అంకెలు ఉండకూడదు.', 'नाम में अंक नहीं होने चाहिए।'),
  name_long: L(
    'That sounds like a sentence. Please say only the name, like RAVI KUMAR.',
    'అది వాక్యంలా ఉంది. దయచేసి పేరు మాత్రమే చెప్పండి, ఉదా. RAVI KUMAR.',
    'यह वाक्य जैसा लग रहा है। कृपया सिर्फ़ नाम बताइए, जैसे RAVI KUMAR।',
  ),
  name_short: L('That name looks too short.', 'ఆ పేరు చాలా చిన్నగా ఉంది.', 'यह नाम बहुत छोटा लग रहा है।'),
  date_invalid: L(
    'I could not understand the date. Please say day, month and year, like 15 August 1995.',
    'తేదీ అర్థం కాలేదు. రోజు, నెల, సంవత్సరం చెప్పండి, ఉదాహరణకు 15 ఆగస్టు 1995.',
    'तारीख समझ नहीं आई। दिन, महीना और साल बताइए, जैसे 15 अगस्त 1995।',
  ),
  date_future: L('That date is in the future.', 'ఆ తేదీ భవిష్యత్తులో ఉంది.', 'यह तारीख भविष्य की है।'),
  date_too_old: L('That year looks too old. Please check it.', 'ఆ సంవత్సరం చాలా పాతదిగా ఉంది. ఒకసారి చూడండి.', 'यह साल बहुत पुराना लग रहा है। कृपया जाँचें।'),
  number_missing: L(
    "I didn't hear any numbers. Please say the digits one by one.",
    'నాకు అంకెలు వినిపించలేదు. దయచేసి ఒక్కో అంకె చెప్పండి.',
    'मुझे कोई अंक सुनाई नहीं दिए। कृपया एक-एक अंक बोलिए।',
  ),
  mobile_length: L(
    'A mobile number has 10 digits, but I heard only {count}: {heard}.',
    'మొబైల్ నంబర్‌లో 10 అంకెలు ఉంటాయి, కానీ నాకు {count} మాత్రమే వినిపించాయి: {heard}.',
    'मोबाइल नंबर में 10 अंक होते हैं, पर मुझे सिर्फ़ {count} सुनाई दिए: {heard}।',
  ),
  mobile_start: L(
    'Indian mobile numbers start with 6, 7, 8 or 9.',
    'భారతీయ మొబైల్ నంబర్లు 6, 7, 8 లేదా 9తో మొదలవుతాయి.',
    'भारतीय मोबाइल नंबर 6, 7, 8 या 9 से शुरू होते हैं।',
  ),
  email_invalid: L(
    'That email does not look right. It should be like name@gmail.com.',
    'ఆ ఈమెయిల్ సరిగ్గా లేదు. ఇలా ఉండాలి: name@gmail.com.',
    'यह ईमेल सही नहीं लग रहा। ऐसा होना चाहिए: name@gmail.com।',
  ),
  pincode_invalid: L(
    'A PIN code has 6 digits and does not start with 0.',
    'పిన్ కోడ్‌లో 6 అంకెలు ఉంటాయి, 0తో మొదలవదు.',
    'पिन कोड में 6 अंक होते हैं और यह 0 से शुरू नहीं होता।',
  ),
  aadhaar_length: L(
    'An Aadhaar number has 12 digits, but I heard {count}: {heard}.',
    'ఆధార్ నంబర్‌లో 12 అంకెలు ఉంటాయి, కానీ నాకు {count} వినిపించాయి: {heard}.',
    'आधार नंबर में 12 अंक होते हैं, पर मुझे {count} सुनाई दिए: {heard}।',
  ),
  aadhaar_checksum: L(
    'That Aadhaar number does not pass the check. One digit may be wrong — please read it again slowly.',
    'ఆ ఆధార్ నంబర్ సరిపోవడం లేదు. ఒక అంకె తప్పు ఉండవచ్చు — మళ్ళీ నెమ్మదిగా చెప్పండి.',
    'यह आधार नंबर जाँच में सही नहीं निकला। शायद एक अंक गलत है — कृपया धीरे-धीरे दोबारा बताइए।',
  ),
  pan_invalid: L(
    'A PAN has 10 characters: 5 letters, 4 numbers, 1 letter — like ABCDE1234F.',
    'PANలో 10 అక్షరాలు: 5 అక్షరాలు, 4 అంకెలు, 1 అక్షరం — ఉదా. ABCDE1234F.',
    'PAN में 10 अक्षर होते हैं: 5 अक्षर, 4 अंक, 1 अक्षर — जैसे ABCDE1234F।',
  ),
  ifsc_invalid: L(
    'An IFSC code has 11 characters, like SBIN0001234. It is printed on your passbook or cheque.',
    'IFSC కోడ్‌లో 11 అక్షరాలు ఉంటాయి, ఉదా. SBIN0001234. ఇది పాస్‌బుక్ లేదా చెక్‌పై ఉంటుంది.',
    'IFSC कोड में 11 अक्षर होते हैं, जैसे SBIN0001234। यह पासबुक या चेक पर छपा होता है।',
  ),
  number_invalid: L('Please say only the number.', 'దయచేసి సంఖ్య మాత్రమే చెప్పండి.', 'कृपया सिर्फ़ संख्या बताइए।'),
  choice_invalid: L('Please choose one of: {options}.', 'వీటిలో ఒకటి ఎంచుకోండి: {options}.', 'इनमें से एक चुनिए: {options}।'),
  yesno_invalid: L('Please say yes or no.', 'దయచేసి అవును లేదా కాదు అని చెప్పండి.', 'कृपया हाँ या नहीं कहिए।'),
  consent_required: L(
    'I can only prepare the form if you agree. Please say yes when you are ready.',
    'మీరు అంగీకరిస్తేనే ఫారమ్ సిద్ధం చేయగలను. సిద్ధమైనప్పుడు అవును అనండి.',
    'आपकी सहमति होने पर ही मैं फ़ॉर्म तैयार कर सकता हूँ। तैयार हों तो हाँ कहिए।',
  ),
  too_long: L('That answer is too long for this box.', 'ఈ బాక్స్‌కు ఆ సమాధానం చాలా పొడవుగా ఉంది.', 'यह जवाब इस खाने के लिए बहुत लंबा है।'),
}

export function errorText(type: string, lang: Lang, vars: Record<string, string | number> = {}): string {
  const entry = ERRORS[type] ?? ERRORS.empty
  return fill(entry[lang], vars)
}

/** Short, warm openers chosen by detected emotion. Spoken before the rest of the reply. */
export const EMPATHY: Record<string, Localized[]> = {
  worried: [
    L("Don't worry, we'll do this slowly together.", 'భయపడకండి, మనం నెమ్మదిగా కలిసి చేద్దాం.', 'चिंता मत कीजिए, हम धीरे-धीरे साथ में करेंगे।'),
    L('It is okay — mistakes can be fixed before you download.', 'పర్వాలేదు — డౌన్‌లోడ్ చేసే ముందు తప్పులు సరిచేయవచ్చు.', 'कोई बात नहीं — डाउनलोड से पहले गलतियाँ ठीक की जा सकती हैं।'),
  ],
  confused: [
    L('Let me make it simple.', 'సులభంగా చెబుతాను.', 'मैं आसान बनाकर बताता हूँ।'),
    L('No problem, I will explain.', 'పర్వాలేదు, వివరిస్తాను.', 'कोई बात नहीं, मैं समझाता हूँ।'),
  ],
  frustrated: [
    L('Sorry about that. Let me keep it short.', 'క్షమించండి. సంక్షిప్తంగా చెబుతాను.', 'माफ़ कीजिए। मैं छोटा रखता हूँ।'),
    L('I understand, this is tiring. We are almost there.', 'అర్థమైంది, ఇది విసుగ్గా ఉంటుంది. దాదాపు పూర్తయింది.', 'मैं समझता हूँ, यह थकाने वाला है। हम लगभग पहुँच गए हैं।'),
  ],
  sad: [
    L('I am here to help. Take your time.', 'నేను సహాయం చేయడానికి ఉన్నాను. నిదానంగా చెప్పండి.', 'मैं मदद के लिए हूँ। आराम से बताइए।'),
  ],
  urgent: [
    L("Okay, let's go quickly.", 'సరే, త్వరగా చేద్దాం.', 'ठीक है, जल्दी करते हैं।'),
  ],
  angry: [
    L('I am sorry. I will do my best to fix this quickly.', 'క్షమించండి. దీన్ని త్వరగా సరిచేయడానికి ప్రయత్నిస్తాను.', 'मुझे खेद है। मैं इसे जल्दी ठीक करने की पूरी कोशिश करूँगा।'),
  ],
  happy: [L('Great!', 'చాలా బాగుంది!', 'बहुत बढ़िया!')],
}

export function empathy(emotion: string, lang: Lang, seed = 0): string {
  const list = EMPATHY[emotion]
  if (!list?.length) return ''
  return list[Math.abs(seed) % list.length][lang]
}

/** Speech pace multiplier for text-to-speech, per emotion. */
export function paceFor(emotion: string): number {
  switch (emotion) {
    case 'worried':
    case 'nervous':
    case 'sad':
    case 'confused':
      return 0.88
    case 'frustrated':
    case 'angry':
      return 0.92
    case 'urgent':
      return 1.1
    default:
      return 1
  }
}
