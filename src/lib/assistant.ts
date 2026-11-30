import { API_BASE } from './api'

export type Language = 'English' | 'Telugu' | 'Hindi'

export type AssistantSource = {
  title: string
  url: string
  last_checked: string
  excerpt: string
}

export type AssistantReply = {
  intro: string
  sections: { title: string; items: string[] }[]
  note: string
  suggested: string[]
  engine?: string
  sourceCount?: number
  sources?: AssistantSource[]
  refusal_receipt?: string | null
  language?: Language
  emotion?: string
  tone?: string
  pace?: number
  model?: string | null
}

export const assistantUiCopy: Record<Language, {
  title: string
  subtitle: string
  emptyTitle: string
  emptyBody: string
  examples: string[]
  connected: string
  disconnected: string
  official: string
  localAnswer: string
  preparing: string
  placeholder: string
  messageLabel: string
  sendLabel: string
  voiceStartLabel: string
  voiceStopLabel: string
  voiceVolume: string
  uploadVoice: string
  transcribing: string
  listening: string
  voiceInputAdded: string
  voiceTranscribed: string
  voiceFailed: string
  speaking: string
  speechUnsupported: string
  attach: string
  filesNotice: string
  scanning: string
  formScanned: string
  scanFailed: string
  speak: string
  sourceSidebar: string
  lastChecked: string
}> = {
  English: {
    title: 'AI Assistant Workspace',
    subtitle: 'Conversation context is preserved. Voice and text can be used together.',
    emptyTitle: 'How can I help with your application?',
    emptyBody: 'Ask in English, Telugu or Hindi. Answers use official sources and cloud AI.',
    examples: ['I want to apply for a learning driving licence', 'What documents do I need for a passport?', 'Help me open a bank account'],
    connected: 'Service ready',
    disconnected: 'Check your connection',
    official: 'Official-source answer',
    localAnswer: 'Assistant answer',
    preparing: 'Preparing a guided response…',
    placeholder: 'Ask anything about an application…',
    messageLabel: 'Message',
    sendLabel: 'Send message',
    voiceStartLabel: 'Start voice input',
    voiceStopLabel: 'Stop and transcribe',
    voiceVolume: 'Voice volume',
    uploadVoice: 'Upload voice note',
    transcribing: 'Transcribing voice note…',
    listening: 'Listening… speak now.',
    voiceInputAdded: 'Voice input added. Review it, then send.',
    voiceTranscribed: 'Voice note transcribed. Review it, then send.',
    voiceFailed: 'Voice input failed. Please try again.',
    speaking: 'Speaking the response.',
    speechUnsupported: 'Spoken responses are not supported in this browser.',
    attach: 'Attach a form photo',
    filesNotice: 'Form photos are read locally with OCR, then shown in the form workspace.',
    scanning: 'Reading the form photo locally…',
    formScanned: 'Form read locally. Open the form workspace to review the fields.',
    scanFailed: 'The form photo could not be read. Try a clearer image or choose the form type in the form workspace.',
    speak: 'Speak',
    sourceSidebar: 'Source-truth sidebar',
    lastChecked: 'Last checked',
  },
  Telugu: {
    title: 'AI సహాయక కార్యక్షేత్రం',
    subtitle: 'సంభాషణ సందర్భం భద్రపరచబడుతుంది. వాయిస్ మరియు టెక్స్ట్ కలిసి ఉపయోగించవచ్చు.',
    emptyTitle: 'మీ దరఖాస్తులో నేను ఎలా సహాయం చేయాలి?',
    emptyBody: 'ఇంగ్లీష్, తెలుగు లేదా హిందీలో అడగండి. సమాధానాలు అధికారిక వనరులు మరియు క్లౌడ్ AIని ఉపయోగిస్తాయి.',
    examples: ['నాకు లెర్నర్ డ్రైవింగ్ లైసెన్స్ కావాలి', 'పాస్\u200cపోర్ట్\u200cకు ఏ పత్రాలు కావాలి?', 'బ్యాంక్ ఖాతా ఎలా తెరవాలి?'],
    connected: 'సేవ సిద్ధంగా ఉంది',
    disconnected: 'మీ కనెక్షన్\u200cను తనిఖీ చేయండి',
    official: 'అధికారిక వనరుల సమాధానం',
    localAnswer: 'సహాయకుడి సమాధానం',
    preparing: 'మార్గనిర్దేశ సమాధానం సిద్ధం చేస్తోంది…',
    placeholder: 'దరఖాస్తు గురించి ఏదైనా అడగండి…',
    messageLabel: 'సందేశం',
    sendLabel: 'సందేశం పంపు',
    voiceStartLabel: 'వాయిస్ ఇన్\u200cపుట్ ప్రారంభించు',
    voiceStopLabel: 'ఆపి ట్రాన్\u200cస్క్రైబ్ చేయు',
    voiceVolume: 'వాయిస్ వాల్యూమ్',
    uploadVoice: 'వాయిస్ నోట్ అప్\u200cలోడ్ చేయు',
    transcribing: 'వాయిస్ నోట్ ట్రాన్\u200cస్క్రైబ్ చేస్తోంది…',
    listening: 'వింటోంది… ఇప్పుడు మాట్లాడండి.',
    voiceInputAdded: 'వాయిస్ ఇన్\u200cపుట్ జోడించబడింది. సమీక్షించి పంపండి.',
    voiceTranscribed: 'వాయిస్ నోట్ ట్రాన్\u200cస్క్రైబ్ అయ్యింది. సమీక్షించి పంపండి.',
    voiceFailed: 'వాయిస్ ఇన్\u200cపుట్ విఫలమైంది. దయచేసి మళ్లీ ప్రయత్నించండి.',
    speaking: 'సమాధానం చెబుతోంది.',
    speechUnsupported: 'ఈ బ్రౌజర్\u200cలో మాట్లాడే సమాధానాలు మద్దతు లేవు.',
    attach: 'ఫారమ్ ఫోటో జోడించు',
    filesNotice: 'ఫారమ్ ఫోటోలు స్థానికంగా OCR తో చదవబడతాయి, తర్వాత ఫారమ్ వర్క్\u200cస్పేస్\u200cలో కనిపిస్తాయి.',
    scanning: 'ఫారమ్ ఫోటోను స్థానికంగా చదువుతోంది…',
    formScanned: 'ఫారమ్ స్థానికంగా చదవబడింది. ఫీల్డ్\u200cలను సమీక్షించడానికి ఫారమ్ వర్క్\u200cస్పేస్\u200cను తెరవండి.',
    scanFailed: 'ఫారమ్ ఫోటో చదవబడలేదు. మరింత స్పష్టమైన చిత్రం ప్రయత్నించండి లేదా ఫారమ్ వర్క్\u200cస్పేస్\u200cలో ఫారమ్ రకాన్ని ఎంచుకోండి.',
    speak: 'చెప్పు',
    sourceSidebar: 'అధికారిక వనరుల వివరాలు',
    lastChecked: 'చివరిగా తనిఖీ చేసిన తేదీ',
  },
  Hindi: {
    title: 'AI सहायक कार्यक्षेत्र',
    subtitle: 'बातचीत का संदर्भ सुरक्षित रहता है। आवाज़ और टेक्स्ट साथ में इस्तेमाल कर सकते हैं।',
    emptyTitle: 'मैं आपके आवेदन में कैसे मदद कर सकता हूँ?',
    emptyBody: 'अंग्रेज़ी, तेलुगु या हिंदी में पूछें। उत्तर आधिकारिक स्रोतों और क्लाउड AI का उपयोग करते हैं।',
    examples: ['मुझे लर्नर ड्राइविंग लाइसेंस चाहिए', 'पासपोर्ट के लिए किन दस्तावेज़ों की ज़रूरत है?', 'बैंक खाता कैसे खोलूँ?'],
    connected: 'सेवा तैयार है',
    disconnected: 'अपना कनेक्शन जाँचें',
    official: 'आधिकारिक स्रोत उत्तर',
    localAnswer: 'सहायक उत्तर',
    preparing: 'मार्गदर्शित उत्तर तैयार हो रहा है…',
    placeholder: 'आवेदन के बारे में कुछ भी पूछें…',
    messageLabel: 'संदेश',
    sendLabel: 'संदेश भेजें',
    voiceStartLabel: 'आवाज़ इनपुट शुरू करें',
    voiceStopLabel: 'रोकें और ट्रांसक्राइब करें',
    voiceVolume: 'आवाज़ की मात्रा',
    uploadVoice: 'आवाज़ नोट अपलोड करें',
    transcribing: 'आवाज़ नोट ट्रांसक्राइब हो रहा है…',
    listening: 'सुन रहा हूँ… अब बोलें।',
    voiceInputAdded: 'आवाज़ इनपुट जोड़ा गया। देखें और फिर भेजें।',
    voiceTranscribed: 'आवाज़ नोट ट्रांसक्राइब हो गया। देखें और फिर भेजें।',
    voiceFailed: 'आवाज़ इनपुट विफल हो गया। कृपया फिर प्रयास करें।',
    speaking: 'उत्तर बोला जा रहा है।',
    speechUnsupported: 'इस ब्राउज़र में बोले गए उत्तर समर्थित नहीं हैं।',
    attach: 'फ़ॉर्म फ़ोटो जोड़ें',
    filesNotice: 'फ़ॉर्म फ़ोटो स्थानीय OCR से पढ़ी जाती हैं, फिर फ़ॉर्म वर्कस्पेस में दिखाई देती हैं।',
    scanning: 'फ़ॉर्म फ़ोटो स्थानीय रूप से पढ़ी जा रही है…',
    formScanned: 'फ़ॉर्म स्थानीय रूप से पढ़ लिया गया। फ़ील्ड देखने के लिए फ़ॉर्म वर्कस्पेस खोलें।',
    scanFailed: 'फ़ॉर्म फ़ोटो नहीं पढ़ी जा सकी। स्पष्ट छवि आज़माएँ या फ़ॉर्म वर्कस्पेस में फ़ॉर्म प्रकार चुनें।',
    speak: 'बोलें',
    sourceSidebar: 'आधिकारिक स्रोत विवरण',
    lastChecked: 'अंतिम जाँच',
  },
}

function fallbackCurrentFactReply(input: string, language: Language): AssistantReply | null {
  const value = input.toLowerCase().trim()
  const cmQuestion = /\bcm\b|\bchief minister\b|ముఖ్యమంత్రి|సిఎం|సీఎం|मुख्यमंत्री|सीएम/i.test(value)
  if (!cmQuestion) return null
  const telanganaSource: AssistantSource = {
    title: 'Telangana State Portal - Chief Minister',
    url: 'https://www.telangana.gov.in/government/chief-minister',
    last_checked: '2026-11-30',
    excerpt: 'The Telangana State Portal lists Sri Anumula Revanth Reddy as the Chief Minister.',
  }
  const direct = (intro: string, source?: AssistantSource): AssistantReply => ({
    intro,
    sections: source ? [{ title: 'Verified source', items: [source.excerpt] }] : [],
    note: '',
    suggested: source ? [`Check the official ${source.title} page`] : [],
    engine: source ? 'official-fact' : 'safe-local-fallback',
    sourceCount: source ? 1 : 0,
    sources: source ? [source] : [],
    refusal_receipt: null,
    language,
    model: source ? 'official-fact' : 'deterministic',
    emotion: 'neutral',
    tone: 'warm',
    pace: 1,
  })
  if (/telangana|తెలంగాణ|तेलंगाना/i.test(value)) {
    return direct(
      language === 'Telugu'
        ? 'తెలంగాణ ముఖ్యమంత్రి శ్రీ ఎ. రేవంత్ రెడ్డి. ఈ వివరాలు తెలంగాణ ప్రభుత్వ అధికారిక పోర్టల్\u200cలో ఉన్నాయి.'
        : language === 'Hindi'
          ? 'तेलंगाना के मुख्यमंत्री श्री ए. रेवंत रेड्डी हैं। यह जानकारी तेलंगाना सरकार के आधिकारिक पोर्टल पर है।'
          : 'The Chief Minister of Telangana is A. Revanth Reddy. This is listed on the Telangana government official portal.',
      telanganaSource,
    )
  }
  if (/india|indian|ఇండియా|భారత|भारत/i.test(value)) {
    return direct(
      language === 'Telugu'
        ? 'భారతదేశానికి ముఖ్యమంత్రి లేరు; ప్రధాన మంత్రి ఉంటారు. ప్రస్తుత ప్రధాన మంత్రి నరేంద్ర మోదీ.'
        : language === 'Hindi'
          ? 'भारत के मुख्यमंत्री नहीं होते; भारत के प्रधानमंत्री होते हैं। वर्तमान प्रधानमंत्री नरेंद्र मोदी हैं।'
          : 'India does not have a Chief Minister; it has a Prime Minister. The Prime Minister of India is Narendra Modi.',
    )
  }
  return direct(
    language === 'Telugu'
      ? 'ఏ రాష్ట్ర ముఖ్యమంత్రిని అడుగుతున్నారు? మీరు తెలంగాణ అడిగితే, ముఖ్యమంత్రి శ్రీ ఎ. రేవంత్ రెడ్డి.'
      : language === 'Hindi'
        ? 'आप किस राज्य के मुख्यमंत्री के बारे में पूछ रहे हैं? अगर तेलंगाना पूछ रहे हैं, तो मुख्यमंत्री श्री ए. रेवंत रेड्डी हैं।'
        : "Which state's Chief Minister do you mean? If you mean Telangana, the Chief Minister is A. Revanth Reddy.",
    telanganaSource,
  )
}

export function fallbackAssistantReply(
  input: string,
  language: Language,
  history: Array<Record<string, unknown>> = [],
): AssistantReply {
  const say = (english: string, telugu: string, hindi: string) =>
    language === 'Telugu' ? telugu : language === 'Hindi' ? hindi : english
  const value = input.toLowerCase()
  const factReply = fallbackCurrentFactReply(input, language)
  if (factReply) return factReply
  const previous = [...history].reverse().find((item) => item?.role === 'user' && typeof item.text === 'string') as
    | { text: string }
    | undefined
  const followUp = /^(tell me more|continue|go on|what next|next|ok|okay|and)$/.test(value.trim())
  const emotion = /\b(worried|nervous|scared|afraid|mistake)\b|భయ|ఆందోళ|घबरा|डर/.test(value)
    ? 'worried'
    : /\b(frustrated|angry|annoyed)\b|ఇబ్బంది|गुस्सा|परेशान/.test(value)
      ? 'frustrated'
      : /\b(urgent|quickly|asap|today|deadline)\b|తొందర|गडुव|जल्दी|आज/.test(value)
        ? 'urgent'
        : /\b(confused|don't understand|not clear|explain)\b|అర్థం కావ|समझ नहीं/.test(value)
          ? 'confused'
          : 'neutral'
  const empathy =
    emotion === 'worried'
      ? say('Do not worry, ', 'చింతించకండి, ', 'चिंता मत कीजिए, ')
      : emotion === 'frustrated'
        ? say('Sorry about that. ', 'క్షమించండి. ', 'माफ़ कीजिए। ')
        : emotion === 'urgent'
          ? say('Here is the quickest safe step. ', 'ఇదే వేగవంతమైన సురక్షితమైన చర్య. ', 'यह सबसे तेज़ सुरक्षित कदम है। ')
          : emotion === 'confused'
            ? say('I will keep this simple. ', 'నేను దీన్ని సులభంగా చెబుతాను. ', 'मैं इसे आसान बनाकर बताऊँगा। ')
            : ''
  const context = followUp && previous?.text
    ? say(`Continuing from "${previous.text}", `, `మీ మునుపటి ప్రశ్న "${previous.text}" కొనసాగిస్తూ, `, `"${previous.text}" को जारी रखते हुए, `)
    : ''
  return {
    intro: `${empathy}${context}${say(
      'I can still guide you safely step by step. Keep your identity, address, date-of-birth and contact proofs ready, enter details exactly as printed, and check current fees or deadlines on the official page.',
      'నేను ఇప్పటికీ మీకు సురక్షితంగా ఒక్కొక్కటిగా మార్గనిర్దేశం చేయగలను. గుర్తింపు, చిరునామా, జన్మ తేదీ, సంప్రదింపు రుజువులు సిద్ధంగా ఉంచండి, వివరాలను ముద్రించిన విధంగానే నమోదు చేయండి, ప్రస్తుత రుసుములు లేదా గడువులను అధికారిక పేజీలో తనిఖీ చేయండి.',
      'मैं अभी भी आपको सुरक्षित रूप से चरण दर चरण मार्गदर्शन कर सकता हूँ। पहचान, पता, जन्म तिथि और संपर्क प्रमाण तैयार रखें, विवरण वैसे ही दर्ज करें जैसे छपे हैं, और वर्तमान शुल्क या अंतिम तिथि आधिकारिक पेज पर देखें।',
    )}`,
    sections: [
      {
        title: say('Next safe step', 'తదుపరి సురక్షిత చర్య', 'अगला सुरक्षित कदम'),
        items: [
          say('Find the correct official portal for this form.', 'ఈ ఫారమ్\u200cకు సరైన అధికారిక పోర్టల్\u200cను కనుక్కోండి.', 'इस फ़ॉर्म के लिए सही आधिकारिक पोर्टल खोजें।'),
          say('Review every answer before submitting.', 'సమర్పించే ముందు ప్రతి సమాధానాన్ని పరిశీలించండి.', 'जमा करने से पहले हर उत्तर की समीक्षा करें।'),
        ],
      },
    ],
    note: say('Never share OTPs, passwords or card PINs with the assistant.', 'OTP, పాస్\u200cవర్డ్ లేదా కార్డ్ PIN\u200cను సహాయకుడికి చెప్పకండి.', 'OTP, पासवर्ड या कार्ड PIN सहायक को न बताएँ।'),
    suggested: [say('What documents do I need?', 'నాకు ఏ పత్రాలు కావాలి?', 'मुझे कौन से दस्तावेज़ चाहिए?')],
    engine: 'safe-local-fallback',
    sourceCount: 0,
    sources: [],
    refusal_receipt: null,
    language,
    model: 'deterministic',
    emotion,
    tone: emotion === 'urgent' ? 'direct' : 'warm',
    pace: emotion === 'urgent' ? 1.1 : 1,
  }
}

export async function requestAssistantReply(
  input: string,
  language: Language,
  model?: string | null,
  history?: Array<Record<string, unknown>>,
): Promise<AssistantReply> {
  const response = await fetch(`${API_BASE}/api/assistant`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: input, language, model: model ?? null, history: history ?? [] }),
  })

  if (!response.ok) {
    const detail = await response.json().catch(() => ({ detail: 'Assistant request failed' }))
    throw new Error(detail.detail ?? 'Assistant request failed')
  }

  return (await response.json()) as AssistantReply
}

export const languageLocale: Record<Language, string> = {
  English: 'en-IN',
  Telugu: 'te-IN',
  Hindi: 'hi-IN',
}
