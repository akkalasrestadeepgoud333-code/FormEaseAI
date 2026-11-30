import type { Language } from './assistant'

// Words on the main screens, in all three languages. Kept short on purpose:
// many users read slowly, so every label is a few simple words with an icon next to it.

export type UiCopy = {
  nav: { home: string; fill: string; ask: string; more: string; explore: string; scan: string; tools: string; recovery: string; mobile: string; signIn: string; profile: string }
  languageTitle: string
  home: {
    hello: string
    title: string
    subtitle: string
    micIdle: string
    micListening: string
    micHint: string
    typePlaceholder: string
    go: string
    pickService: string
    howTitle: string
    how: string[]
    privacy: string
    resume: string
    resumeButton: string
  }
  guided: {
    live: { start: string; hint: string; end: string; connecting: string; listening: string; thinking: string; speaking: string; ended: string; you: string; errMic: string; errOff: string; errBusy: string; errConnect: string }
    step: string // "Step {n} of {total}"
    speak: string
    stop: string
    listening: string
    thinking: string
    typeAnswer: string
    send: string
    why: string
    repeat: string
    back: string
    skip: string
    exit: string
    optional: string
    offline: string
    reviewTitle: string
    reviewHint: string
    edit: string
    empty: string
    consent: string
    download: string
    downloading: string
    downloaded: string
    nextSteps: string
    startOver: string
    official: string
    draftNote: string
    voiceOn: string
    voiceOff: string
    slower: string
    normal: string
    you: string
    agent: string
    saveError: string
    restart: string
    restartConfirm: string
    sectionDone: string
    appTooOld: string
  }
}

export const uiCopy: Record<Language, UiCopy> = {
  English: {
    nav: { home: 'Home', fill: 'Fill a form', ask: 'Ask a question', more: 'More', explore: 'Explore services', scan: 'Scan a paper form', tools: 'Power tools', recovery: 'Recovery lab', mobile: 'Mobile app', signIn: 'Sign in', profile: 'My profile' },
    languageTitle: 'Choose your language',
    home: {
      hello: 'Namaste!',
      title: 'Tell me what you need. I will fill the form with you.',
      subtitle: 'Speak or tap. One simple question at a time, in your language.',
      micIdle: 'Tap and speak',
      micListening: 'Listening… tap to stop',
      micHint: 'Say something like: “I want a new Aadhaar card”',
      typePlaceholder: 'Or type here…',
      go: 'Go',
      pickService: 'Or choose a service',
      howTitle: 'How it works',
      how: ['Choose a service or just say it.', 'Answer simple questions by voice or touch.', 'Check your details and download the filled PDF.'],
      privacy: 'Your answers stay on your device. Nothing is submitted to the government without you.',
      resume: 'You have an unfinished form:',
      resumeButton: 'Continue',
    },
    guided: {
      live: { start: 'Talk live', hint: 'Talk naturally, like a phone call. You can interrupt me any time.', end: 'End live talk', connecting: 'Connecting…', listening: 'Listening — just talk', thinking: 'Checking your answer…', speaking: 'Speaking — talk to interrupt', ended: 'Live talk ended. Tap the mic or Talk live to continue.', you: 'You', errMic: 'Please allow the microphone to use Live talk.', errOff: 'Live talk is not switched on for this site yet. Use the mic button below.', errBusy: 'Live talk is busy right now. Please use the mic button below.', errConnect: 'Could not start Live talk. Please use the mic button below.' },
      step: 'Question {n} of {total}',
      speak: 'Speak',
      stop: 'Stop',
      listening: 'Listening…',
      thinking: 'Thinking…',
      typeAnswer: 'Type your answer',
      send: 'Send',
      why: 'Why?',
      repeat: 'Repeat',
      back: 'Back',
      skip: 'Skip',
      exit: 'Save & exit',
      optional: 'Optional',
      offline: 'No internet — using offline mode. Your answers are still checked.',
      reviewTitle: 'Check your details',
      reviewHint: 'Tap a row to change it.',
      edit: 'Change',
      empty: 'Not given',
      consent: 'I confirm these details are correct, and I will submit this form myself at the official office or website.',
      download: 'Download filled PDF',
      downloading: 'Making your PDF…',
      downloaded: 'PDF ready! It is saved on your device.',
      nextSteps: 'What to do next',
      startOver: 'Start another form',
      official: 'Official website',
      draftNote: 'This is a filled draft to help you. It is not submitted anywhere.',
      voiceOn: 'Voice on',
      voiceOff: 'Voice off',
      slower: 'Slower',
      normal: 'Normal speed',
      you: 'You',
      agent: 'Sahayak',
      saveError: 'Could not save the PDF. Please try again.',
      restart: 'Start again',
      restartConfirm: 'Clear all answers for this form?',
      sectionDone: 'done',
      appTooOld: 'This installed app is an older version that cannot save PDFs. Please install the latest app, or open this website in Chrome and download from there.',
    },
  },
  Telugu: {
    nav: { home: 'హోమ్', fill: 'ఫారమ్ నింపండి', ask: 'ప్రశ్న అడగండి', more: 'ఇంకా', explore: 'సేవలు చూడండి', scan: 'పేపర్ ఫారమ్ స్కాన్', tools: 'అదనపు టూల్స్', recovery: 'రికవరీ ల్యాబ్', mobile: 'మొబైల్ యాప్', signIn: 'సైన్ ఇన్', profile: 'నా ప్రొఫైల్' },
    languageTitle: 'మీ భాషను ఎంచుకోండి',
    home: {
      hello: 'నమస్తే!',
      title: 'మీకు ఏమి కావాలో చెప్పండి. మీతో కలిసి ఫారమ్ నింపుతాను.',
      subtitle: 'మాట్లాడండి లేదా నొక్కండి. మీ భాషలో, ఒక్కోసారి ఒక సులభమైన ప్రశ్న.',
      micIdle: 'నొక్కి మాట్లాడండి',
      micListening: 'వింటున్నాను… ఆపడానికి నొక్కండి',
      micHint: 'ఇలా చెప్పండి: “నాకు కొత్త ఆధార్ కార్డు కావాలి”',
      typePlaceholder: 'లేదా ఇక్కడ టైప్ చేయండి…',
      go: 'వెళ్ళు',
      pickService: 'లేదా ఒక సేవను ఎంచుకోండి',
      howTitle: 'ఎలా పనిచేస్తుంది',
      how: ['సేవను ఎంచుకోండి లేదా చెప్పండి.', 'సులభమైన ప్రశ్నలకు మాటతో లేదా నొక్కి జవాబు ఇవ్వండి.', 'వివరాలు చూసి, నింపిన PDF డౌన్‌లోడ్ చేయండి.'],
      privacy: 'మీ సమాధానాలు మీ పరికరంలోనే ఉంటాయి. మీకు తెలియకుండా ప్రభుత్వానికి ఏదీ పంపబడదు.',
      resume: 'మీకు పూర్తికాని ఫారమ్ ఉంది:',
      resumeButton: 'కొనసాగించు',
    },
    guided: {
      live: { start: 'ఫోన్‌లా మాట్లాడండి', hint: 'ఫోన్‌లో మాట్లాడినట్లే సహజంగా మాట్లాడండి. నేను మాట్లాడుతున్నప్పుడు కూడా మీరు మధ్యలో మాట్లాడవచ్చు.', end: 'లైవ్ సంభాషణ ఆపండి', connecting: 'కలుపుతున్నాను…', listening: 'వింటున్నాను — మాట్లాడండి', thinking: 'మీ సమాధానం చూస్తున్నాను…', speaking: 'మాట్లాడుతున్నాను — ఆపడానికి మాట్లాడండి', ended: 'లైవ్ సంభాషణ ముగిసింది. కొనసాగించడానికి మైక్ లేదా ఫోన్‌లా మాట్లాడండి నొక్కండి.', you: 'మీరు', errMic: 'లైవ్ సంభాషణ కోసం మైక్రోఫోన్‌కు అనుమతి ఇవ్వండి.', errOff: 'ఈ సైట్‌లో లైవ్ సంభాషణ ఇంకా ఆన్ చేయలేదు. కింద మైక్ బటన్ వాడండి.', errBusy: 'లైవ్ సంభాషణ ఇప్పుడు బిజీగా ఉంది. కింద మైక్ బటన్ వాడండి.', errConnect: 'లైవ్ సంభాషణ మొదలుపెట్టలేకపోయాను. కింద మైక్ బటన్ వాడండి.' },
      step: '{total} లో {n}వ ప్రశ్న',
      speak: 'మాట్లాడండి',
      stop: 'ఆపు',
      listening: 'వింటున్నాను…',
      thinking: 'ఆలోచిస్తున్నాను…',
      typeAnswer: 'మీ సమాధానం టైప్ చేయండి',
      send: 'పంపు',
      why: 'ఎందుకు?',
      repeat: 'మళ్ళీ',
      back: 'వెనక్కి',
      skip: 'వదిలేయి',
      exit: 'సేవ్ చేసి బయటకు',
      optional: 'ఐచ్ఛికం',
      offline: 'ఇంటర్నెట్ లేదు — ఆఫ్‌లైన్ మోడ్. మీ సమాధానాలు ఇప్పటికీ తనిఖీ అవుతాయి.',
      reviewTitle: 'మీ వివరాలు చూడండి',
      reviewHint: 'మార్చడానికి ఆ వరుసను నొక్కండి.',
      edit: 'మార్చు',
      empty: 'ఇవ్వలేదు',
      consent: 'ఈ వివరాలు సరైనవని నిర్ధారిస్తున్నాను. ఈ ఫారమ్‌ను అధికారిక కార్యాలయం లేదా వెబ్‌సైట్‌లో నేనే సమర్పిస్తాను.',
      download: 'నింపిన PDF డౌన్‌లోడ్',
      downloading: 'మీ PDF తయారవుతోంది…',
      downloaded: 'PDF సిద్ధం! మీ పరికరంలో సేవ్ అయింది.',
      nextSteps: 'తర్వాత ఏం చేయాలి',
      startOver: 'మరో ఫారమ్ మొదలుపెట్టు',
      official: 'అధికారిక వెబ్‌సైట్',
      draftNote: 'ఇది మీకు సహాయం కోసం నింపిన డ్రాఫ్ట్. ఎక్కడికీ సమర్పించబడలేదు.',
      voiceOn: 'వాయిస్ ఆన్',
      voiceOff: 'వాయిస్ ఆఫ్',
      slower: 'నెమ్మదిగా',
      normal: 'సాధారణ వేగం',
      you: 'మీరు',
      agent: 'సహాయక్',
      saveError: 'PDF సేవ్ కాలేదు. మళ్ళీ ప్రయత్నించండి.',
      restart: 'మళ్ళీ మొదలుపెట్టు',
      restartConfirm: 'ఈ ఫారమ్ సమాధానాలన్నీ తొలగించాలా?',
      sectionDone: 'పూర్తి',
      appTooOld: 'ఫోన్‌లో ఉన్న యాప్ పాత వెర్షన్, ఇది PDF సేవ్ చేయలేదు. కొత్త యాప్ ఇన్‌స్టాల్ చేయండి, లేదా ఈ వెబ్‌సైట్‌ను Chromeలో తెరిచి అక్కడ డౌన్‌లోడ్ చేయండి.',
    },
  },
  Hindi: {
    nav: { home: 'होम', fill: 'फ़ॉर्म भरें', ask: 'सवाल पूछें', more: 'और', explore: 'सेवाएँ देखें', scan: 'कागज़ी फ़ॉर्म स्कैन', tools: 'अतिरिक्त टूल', recovery: 'रिकवरी लैब', mobile: 'मोबाइल ऐप', signIn: 'साइन इन', profile: 'मेरी प्रोफ़ाइल' },
    languageTitle: 'अपनी भाषा चुनें',
    home: {
      hello: 'नमस्ते!',
      title: 'बताइए आपको क्या चाहिए। मैं आपके साथ फ़ॉर्म भरूँगा।',
      subtitle: 'बोलिए या दबाइए। आपकी भाषा में, एक बार में एक आसान सवाल।',
      micIdle: 'दबाकर बोलिए',
      micListening: 'सुन रहा हूँ… रोकने के लिए दबाइए',
      micHint: 'ऐसे बोलिए: “मुझे नया आधार कार्ड चाहिए”',
      typePlaceholder: 'या यहाँ टाइप करें…',
      go: 'चलें',
      pickService: 'या कोई सेवा चुनें',
      howTitle: 'यह कैसे काम करता है',
      how: ['सेवा चुनें या बस बोलें।', 'आसान सवालों के जवाब बोलकर या दबाकर दें।', 'जानकारी जाँचें और भरा हुआ PDF डाउनलोड करें।'],
      privacy: 'आपके जवाब आपके डिवाइस पर ही रहते हैं। आपकी मर्ज़ी के बिना सरकार को कुछ नहीं भेजा जाता।',
      resume: 'आपका एक फ़ॉर्म अधूरा है:',
      resumeButton: 'जारी रखें',
    },
    guided: {
      live: { start: 'फ़ोन की तरह बात करें', hint: 'फ़ोन पर बात करने की तरह आराम से बोलिए। मेरे बोलते समय भी आप बीच में बोल सकते हैं।', end: 'लाइव बातचीत बंद करें', connecting: 'जोड़ रहा हूँ…', listening: 'सुन रहा हूँ — बोलिए', thinking: 'आपका जवाब देख रहा हूँ…', speaking: 'बोल रहा हूँ — रोकने के लिए बोलिए', ended: 'लाइव बातचीत खत्म हुई। जारी रखने के लिए माइक या फ़ोन की तरह बात करें दबाइए।', you: 'आप', errMic: 'लाइव बातचीत के लिए माइक्रोफ़ोन की अनुमति दीजिए।', errOff: 'इस साइट पर लाइव बातचीत अभी चालू नहीं है। नीचे माइक बटन इस्तेमाल करें।', errBusy: 'लाइव बातचीत अभी व्यस्त है। नीचे माइक बटन इस्तेमाल करें।', errConnect: 'लाइव बातचीत शुरू नहीं हो सकी। नीचे माइक बटन इस्तेमाल करें।' },
      step: '{total} में से सवाल {n}',
      speak: 'बोलिए',
      stop: 'रोकें',
      listening: 'सुन रहा हूँ…',
      thinking: 'सोच रहा हूँ…',
      typeAnswer: 'अपना जवाब टाइप करें',
      send: 'भेजें',
      why: 'क्यों?',
      repeat: 'दोबारा',
      back: 'पीछे',
      skip: 'छोड़ें',
      exit: 'सेव करके बाहर',
      optional: 'वैकल्पिक',
      offline: 'इंटरनेट नहीं है — ऑफ़लाइन मोड। आपके जवाब फिर भी जाँचे जा रहे हैं।',
      reviewTitle: 'अपनी जानकारी जाँचें',
      reviewHint: 'बदलने के लिए उस पंक्ति को दबाएँ।',
      edit: 'बदलें',
      empty: 'नहीं दिया',
      consent: 'मैं पुष्टि करता/करती हूँ कि यह जानकारी सही है, और यह फ़ॉर्म आधिकारिक कार्यालय या वेबसाइट पर खुद जमा करूँगा/करूँगी।',
      download: 'भरा हुआ PDF डाउनलोड करें',
      downloading: 'आपका PDF बन रहा है…',
      downloaded: 'PDF तैयार! यह आपके डिवाइस पर सेव हो गया।',
      nextSteps: 'आगे क्या करें',
      startOver: 'दूसरा फ़ॉर्म शुरू करें',
      official: 'आधिकारिक वेबसाइट',
      draftNote: 'यह आपकी मदद के लिए भरा हुआ ड्राफ़्ट है। इसे कहीं जमा नहीं किया गया है।',
      voiceOn: 'आवाज़ चालू',
      voiceOff: 'आवाज़ बंद',
      slower: 'धीरे',
      normal: 'सामान्य गति',
      you: 'आप',
      agent: 'सहायक',
      saveError: 'PDF सेव नहीं हो सका। कृपया फिर से कोशिश करें।',
      restart: 'फिर से शुरू करें',
      restartConfirm: 'इस फ़ॉर्म के सारे जवाब मिटा दें?',
      sectionDone: 'पूरा',
      appTooOld: 'फ़ोन में लगा ऐप पुराना संस्करण है, जो PDF सेव नहीं कर सकता। कृपया नया ऐप इंस्टॉल करें, या यह वेबसाइट Chrome में खोलकर वहाँ से डाउनलोड करें।',
    },
  },
}

export function fillCopy(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (_m, key: string) => String(vars[key] ?? ''))
}

const VOICE_ERROR_TEXT: Record<string, Record<Language, string>> = {
  VOICE_QUOTA: {
    English: "Today's free voice limit on our server is used up (it resets at 5:30 AM). Voice still works in Google Chrome or Microsoft Edge — or type your answer below.",
    Telugu: 'మా సర్వర్‌లో ఈరోజు ఉచిత వాయిస్ పరిమితి అయిపోయింది (ఉదయం 5:30కి మళ్ళీ వస్తుంది). Google Chrome లేదా Microsoft Edgeలో వాయిస్ పనిచేస్తుంది — లేదా కింద టైప్ చేయండి.',
    Hindi: 'हमारे सर्वर की आज की मुफ़्त आवाज़ सीमा ख़त्म हो गई है (सुबह 5:30 बजे फिर मिलेगी)। Google Chrome या Microsoft Edge में आवाज़ काम करती है — या नीचे टाइप करें।',
  },
  VOICE_BROWSER: {
    English: 'This browser cannot do free voice typing. Please open FormEase in Google Chrome or Microsoft Edge — or type your answer below.',
    Telugu: 'ఈ బ్రౌజర్‌లో ఉచిత వాయిస్ టైపింగ్ పనిచేయదు. FormEaseను Google Chrome లేదా Microsoft Edgeలో తెరవండి — లేదా కింద టైప్ చేయండి.',
    Hindi: 'इस ब्राउज़र में मुफ़्त आवाज़ टाइपिंग नहीं चलती। FormEase को Google Chrome या Microsoft Edge में खोलें — या नीचे टाइप करें।',
  },
  VOICE_SILENT: {
    English: "Your microphone is not sending any sound — the green bar did not move. Check the mic is not muted, and choose the right microphone in Windows: Settings → System → Sound → Input. You can also type below.",
    Telugu: 'మీ మైక్రోఫోన్ నుండి శబ్దం రావడం లేదు — ఆకుపచ్చ బార్ కదలలేదు. మైక్ మ్యూట్‌లో లేదని చూడండి, Windows Settings → System → Sound → Input లో సరైన మైక్రోఫోన్ ఎంచుకోండి. కింద టైప్ కూడా చేయవచ్చు.',
    Hindi: 'आपके माइक्रोफ़ोन से कोई आवाज़ नहीं आ रही — हरी पट्टी नहीं हिली। देखें कि माइक म्यूट न हो, और Windows Settings → System → Sound → Input में सही माइक्रोफ़ोन चुनें। नीचे टाइप भी कर सकते हैं।',
  },
  VOICE_CHROME: {
    English: "I heard your voice but couldn't make out the words, and today's free backup voice limit is used up. Please try once more, slowly — or open FormEase in Google Chrome, or type below.",
    Telugu: 'మీ గొంతు వినిపించింది కానీ మాటలు అర్థం కాలేదు, ఈరోజు ఉచిత బ్యాకప్ వాయిస్ పరిమితి అయిపోయింది. మళ్లీ నెమ్మదిగా చెప్పండి — లేదా Google Chromeలో తెరవండి, లేదా కింద టైప్ చేయండి.',
    Hindi: 'आपकी आवाज़ सुनाई दी पर शब्द समझ नहीं आए, और आज की मुफ़्त बैकअप आवाज़ सीमा खत्म हो गई है। एक बार फिर धीरे बोलिए — या Google Chrome में खोलें, या नीचे टाइप करें।',
  },
  VOICE_MODEL: {
    English: 'Getting voice ready on this device (only the first time)… {p}%',
    Telugu: 'ఈ పరికరంలో వాయిస్ సిద్ధం చేస్తున్నాను (మొదటిసారి మాత్రమే)… {p}%',
    Hindi: 'इस डिवाइस पर आवाज़ तैयार कर रहा हूँ (सिर्फ़ पहली बार)… {p}%',
  },
  VOICE_WORKING: {
    English: 'Understanding your voice…',
    Telugu: 'మీ మాటలు అర్థం చేసుకుంటున్నాను…',
    Hindi: 'आपकी आवाज़ समझ रहा हूँ…',
  },
  VOICE_NOTHING: {
    English: "I didn't catch that. Tap the mic and speak, or type your answer below.",
    Telugu: 'నాకు వినిపించలేదు. మైక్ నొక్కి మాట్లాడండి, లేదా కింద టైప్ చేయండి.',
    Hindi: 'मुझे सुनाई नहीं दिया। माइक दबाकर बोलिए, या नीचे टाइप करें।',
  },

  VOICE_MIC: {
    English: 'The microphone is blocked. Click the lock icon next to the web address, allow Microphone, then reload the page.',
    Telugu: 'మైక్రోఫోన్ బ్లాక్ అయింది. వెబ్ చిరునామా పక్కన ఉన్న తాళం గుర్తు నొక్కి, మైక్రోఫోన్‌ను అనుమతించి, పేజీ రీలోడ్ చేయండి.',
    Hindi: 'माइक्रोफ़ोन ब्लॉक है। वेब पते के पास ताले के निशान पर क्लिक करें, माइक्रोफ़ोन की अनुमति दें, फिर पेज रीलोड करें।',
  },
}

/** Turns a voice error (code or text) into a clear sentence in the person's language. */
/** Progress text while the on-device voice model downloads. */
export function voiceModelText(percent: number, language: Language): string {
  return VOICE_ERROR_TEXT.VOICE_MODEL[language].replace('{p}', String(percent))
}

/** Message for a listening turn that ended without words. */
export function nothingHeardText(reason: 'silent' | 'unclear' | 'quota', language: Language): string {
  const code = reason === 'silent' ? 'VOICE_SILENT' : reason === 'quota' ? 'VOICE_CHROME' : 'VOICE_NOTHING'
  return VOICE_ERROR_TEXT[code][language]
}

export function voiceErrorText(message: string, language: Language): string {
  for (const [code, text] of Object.entries(VOICE_ERROR_TEXT)) if (message.includes(code)) return text[language]
  if (/microphone|permission|not-allowed/i.test(message)) return VOICE_ERROR_TEXT.VOICE_MIC[language]
  return message
}
