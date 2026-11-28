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
    emptyBody: 'Ask in English, Telugu or Hindi. Answers use official sources and the local Ollama model running on this computer.',
    examples: ['I want to apply for a learning driving licence', 'What documents do I need for a passport?', 'Help me open a bank account'],
    connected: 'Local service ready',
    disconnected: 'Start the local backend',
    official: 'Official-source answer',
    localAnswer: 'Local assistant answer',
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
    emptyBody: 'ఇంగ్లీష్, తెలుగు లేదా హిందీలో అడగండి. సమాధానాలు అధికారిక వనరులను మరియు ఈ కంప్యూటర్\u200cలో నడిచే స్థానిక Ollama మోడల్\u200cను ఉపయోగిస్తాయి.',
    examples: ['నాకు లెర్నర్ డ్రైవింగ్ లైసెన్స్ కావాలి', 'పాస్\u200cపోర్ట్\u200cకు ఏ పత్రాలు కావాలి?', 'బ్యాంక్ ఖాతా ఎలా తెరవాలి?'],
    connected: 'స్థానిక సేవ సిద్ధంగా ఉంది',
    disconnected: 'స్థానిక బ్యాకెండ్\u200cను ప్రారంభించండి',
    official: 'అధికారిక వనరుల సమాధానం',
    localAnswer: 'స్థానిక సహాయక సమాధానం',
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
    emptyBody: 'अंग्रेज़ी, तेलुगु या हिंदी में पूछें। उत्तर आधिकारिक स्रोतों और इस कंप्यूटर पर चलने वाले स्थानीय Ollama मॉडल का उपयोग करते हैं।',
    examples: ['मुझे लर्नर ड्राइविंग लाइसेंस चाहिए', 'पासपोर्ट के लिए किन दस्तावेज़ों की ज़रूरत है?', 'बैंक खाता कैसे खोलूँ?'],
    connected: 'स्थानीय सेवा तैयार है',
    disconnected: 'स्थानीय बैकएंड शुरू करें',
    official: 'आधिकारिक स्रोत उत्तर',
    localAnswer: 'स्थानीय सहायक उत्तर',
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
