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
    },
  },
}

export function fillCopy(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (_m, key: string) => String(vars[key] ?? ''))
}
