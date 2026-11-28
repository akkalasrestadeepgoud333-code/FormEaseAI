import type { Language } from './assistant'

export type AgentUiCopy = {
  title: string
  subtitle: string
  openLabel: string
  closeLabel: string
  idle: string
  listening: string
  processing: string
  speaking: string
  error: string
  connected: string
  disconnected: string
  backendError: string
  transcribing: string
  placeholder: string
  sendLabel: string
  micLabel: string
  micStopLabel: string
  interruptLabel: string
  reviewLabel: string
  confirmLabel: string
  clearLabel: string
  noForm: string
  privacy: string
  filled: string
  issues: string
  context: string
  reviewPrompt: string
  confirmPrompt: string
  confirmation: string
  explainLabel: string
  explainPrompt: string
  repeatLabel: string
  slowLabel: string
  fasterLabel: string
  speedLabel: string
  modelLabel: string
  modelAuto: string
  progressLabel: string
  emotionLabels: Record<string, string>
}

export const agentUiCopy: Record<Language, AgentUiCopy> = {
  English: {
    title: 'FormEase voice agent',
    subtitle: 'I stay with you across pages and remember what you tell me.',
    openLabel: 'Open voice agent',
    closeLabel: 'Close voice agent',
    idle: 'Ready',
    listening: 'Listening',
    processing: 'Thinking',
    speaking: 'Speaking',
    error: 'Voice input needs attention',
    connected: 'Local service ready',
    disconnected: 'Start the local backend',
    backendError: 'The local assistant service is unavailable. Start the backend on this computer and try again.',
    transcribing: 'Transcribing your voice locally…',
    placeholder: 'Type or speak your answer…',
    sendLabel: 'Send message to voice agent',
    micLabel: 'Speak to voice agent',
    micStopLabel: 'Stop listening',
    interruptLabel: 'Stop speaking and listen again',
    reviewLabel: 'Review answers',
    confirmLabel: 'Confirm reviewed answers',
    clearLabel: 'Start a new conversation',
    noForm: 'Open a form to let me fill fields by voice.',
    privacy: 'Local assistant. Nothing is submitted automatically.',
    filled: 'Filled',
    issues: 'Needs attention',
    context: 'Context remembered',
    reviewPrompt: 'Let us review my answers before I finish.',
    confirmPrompt: 'I have reviewed the answers. Confirm them.',
    confirmation: 'Confirmed. Nothing has been submitted. Check the draft and then submit only on the official portal.',
    explainLabel: 'Explain this field',
    explainPrompt: 'Please explain this field in a simple way.',
    repeatLabel: 'Repeat',
    slowLabel: 'Slower',
    fasterLabel: 'Faster',
    speedLabel: 'Speech speed',
    modelLabel: 'Local model',
    modelAuto: 'Auto',
    progressLabel: 'Progress',
    emotionLabels: {
      neutral: 'Calm',
      frustrated: 'Frustrated',
      worried: 'Worried',
      confused: 'Need clarity',
      rushed: 'In a hurry',
      happy: 'Positive',
      hesitant: 'Checking',
    },
  },
  Telugu: {
    title: 'FormEase వాయిస్ ఏజెంట్',
    subtitle: 'నేను పేజీలు మారినా మీతోనే ఉంటూ మీ చెప్పిన వివరాలు గుర్తుంచుకుంటాను.',
    openLabel: 'వాయిస్ ఏజెంట్\u200cను తెరవండి',
    closeLabel: 'వాయిస్ ఏజెంట్\u200cను మూసివేయండి',
    idle: 'సిద్ధంగా ఉంది',
    listening: 'వింటున్నాను',
    processing: 'ఆలోచిస్తున్నాను',
    speaking: 'చెబుతున్నాను',
    error: 'వాయిస్ ఇన్\u200cపుట్\u200cలో సమస్య',
    connected: 'స్థానిక సేవ సిద్ధంగా ఉంది',
    disconnected: 'స్థానిక బ్యాకెండ్\u200cను ప్రారంభించండి',
    backendError: 'స్థానిక సహాయక సేవ అందుబాటులో లేదు. ఈ కంప్యూటర్\u200cలో బ్యాకెండ్\u200cను ప్రారంభించి మళ్లీ ప్రయత్నించండి.',
    transcribing: 'మీ వాయిస్\u200cను స్థానికంగా ట్రాన్\u200cస్క్రైబ్ చేస్తోంది…',
    placeholder: 'మీ సమాధానం టైప్ చేయండి లేదా చెప్పండి…',
    sendLabel: 'వాయిస్ ఏజెంట్\u200cకు సందేశం పంపండి',
    micLabel: 'వాయిస్ ఏజెంట్\u200cతో మాట్లాడండి',
    micStopLabel: 'వినడం ఆపండి',
    interruptLabel: 'మాట్లాడటం ఆపి మళ్లీ వినండి',
    reviewLabel: 'సమాధానాలను సమీక్షించండి',
    confirmLabel: 'సమీక్షించిన సమాధానాలను ధృవీకరించండి',
    clearLabel: 'కొత్త సంభాషణ మొదలుపెట్టండి',
    noForm: 'నేను ఫీల్డ్\u200cలను వాయిస్\u200cతో నమోదు చేయడానికి ఒక ఫారమ్\u200cను తెరవండి.',
    privacy: 'స్థానిక సహాయకుడు. ఏదీ స్వయంచాలకంగా సమర్పించబడదు.',
    filled: 'నమోదు చేశాను',
    issues: 'గమనించాల్సినవి',
    context: 'సందర్భం గుర్తుంది',
    reviewPrompt: 'ముగించే ముందు నా సమాధానాలను సమీక్షిద్దాం.',
    confirmPrompt: 'సమాధానాలను సమీక్షించాను. వాటిని ధృవీకరించండి.',
    confirmation: 'ధృవీకరించాను. ఏదీ సమర్పించబడలేదు. డ్రాఫ్ట్\u200cను తనిఖీ చేసి అధికారిక పోర్టల్\u200cలో మాత్రమే సమర్పించండి.',
    explainLabel: 'ఈ ఫీల్డ్ వివరించండి',
    explainPrompt: 'దయచేసి ఈ ఫీల్డ్\u200cను సులభంగా వివరించండి.',
    repeatLabel: 'మళ్లీ చెప్పండి',
    slowLabel: 'నెమ్మదిగా',
    fasterLabel: 'వేగంగా',
    speedLabel: 'మాట్లాడే వేగం',
    modelLabel: 'స్థానిక మోడల్',
    modelAuto: 'స్వయం',
    progressLabel: 'పురోగతి',
    emotionLabels: {
      neutral: 'ప్రశాంతంగా',
      frustrated: 'చిరాకు',
      worried: 'చింత',
      confused: 'స్పష్టత కావాలి',
      rushed: 'తొందరలో',
      happy: 'సంతోషంగా',
      hesitant: 'ధృవీకరిస్తోంది',
    },
  },
  Hindi: {
    title: 'FormEase वॉइस एजेंट',
    subtitle: 'मैं पेज बदलने पर भी आपके साथ रहता हूँ और आपकी बातें याद रखता हूँ।',
    openLabel: 'वॉइस एजेंट खोलें',
    closeLabel: 'वॉइस एजेंट बंद करें',
    idle: 'तैयार',
    listening: 'सुन रहा हूँ',
    processing: 'सोच रहा हूँ',
    speaking: 'बोल रहा हूँ',
    error: 'वॉइस इनपुट पर ध्यान दें',
    connected: 'स्थानीय सेवा तैयार है',
    disconnected: 'स्थानीय बैकएंड शुरू करें',
    backendError: 'स्थानीय सहायक सेवा उपलब्ध नहीं है। इस कंप्यूटर पर बैकएंड शुरू करें और फिर प्रयास करें।',
    transcribing: 'आपकी आवाज़ स्थानीय रूप से ट्रांसक्राइब हो रही है…',
    placeholder: 'अपना उत्तर टाइप करें या बोलें…',
    sendLabel: 'वॉइस एजेंट को संदेश भेजें',
    micLabel: 'वॉइस एजेंट से बात करें',
    micStopLabel: 'सुनना बंद करें',
    interruptLabel: 'बोलना बंद करें और फिर सुनें',
    reviewLabel: 'उत्तरों की समीक्षा करें',
    confirmLabel: 'समीक्षित उत्तरों की पुष्टि करें',
    clearLabel: 'नई बातचीत शुरू करें',
    noForm: 'मुझे फ़ील्ड भरने देने के लिए कोई फॉर्म खोलें।',
    privacy: 'स्थानीय सहायक। कुछ भी स्वतः जमा नहीं किया जाता।',
    filled: 'भर दिया',
    issues: 'ध्यान देने की ज़रूरत',
    context: 'संदर्भ याद है',
    reviewPrompt: 'खत्म करने से पहले मेरे उत्तरों की समीक्षा कर लें।',
    confirmPrompt: 'मैंने उत्तर देख लिए हैं। इनकी पुष्टि करें।',
    confirmation: 'पुष्टि हो गई। कुछ जमा नहीं किया गया। ड्राफ्ट देखें और केवल अधिकृत पोर्टल पर जमा करें।',
    explainLabel: 'यह फ़ील्ड समझाएँ',
    explainPrompt: 'कृपया यह फ़ील्ड आसान भाषा में समझाएँ।',
    repeatLabel: 'फिर से बोलें',
    slowLabel: 'धीरे',
    fasterLabel: 'तेज़',
    speedLabel: 'बोलने की गति',
    modelLabel: 'स्थानीय मॉडल',
    modelAuto: 'स्वतः',
    progressLabel: 'प्रगति',
    emotionLabels: {
      neutral: 'शांत',
      frustrated: 'निराश',
      worried: 'चिंतित',
      confused: 'स्पष्टता चाहिए',
      rushed: 'जल्दी में',
      happy: 'खुश',
      hesitant: 'जाँच कर रहा हूँ',
    },
  },
}

export function agentReviewPrompt(language: Language) {
  return agentUiCopy[language].reviewPrompt
}

export function agentConfirmPrompt(language: Language) {
  return agentUiCopy[language].confirmPrompt
}

export function agentExplainPrompt(language: Language) {
  return agentUiCopy[language].explainPrompt
}
