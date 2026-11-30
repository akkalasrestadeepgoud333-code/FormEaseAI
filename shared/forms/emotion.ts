// Lightweight emotion detection that works without any AI model (English, Telugu, Hindi, Hinglish).
// The AI model's label is preferred when available; this is the safety net and a second opinion.

export const EMOTIONS = [
  'neutral', 'happy', 'hopeful', 'calm', 'curious', 'confused', 'worried', 'nervous',
  'frustrated', 'sad', 'urgent', 'angry',
] as const
export type Emotion = (typeof EMOTIONS)[number]

const RULES: Array<{ emotion: Emotion; patterns: RegExp[] }> = [
  {
    emotion: 'angry',
    patterns: [/\b(stupid|idiot|useless|nonsense|rubbish|hate this|wtf|damn|bloody|worst)\b/i, /बकवास|बेकार|घटिया|पागल/u, /చెత్త|పనికిరాని|వెధవ/u],
  },
  {
    emotion: 'frustrated',
    patterns: [
      /\b(again and again|not working|still wrong|wrong again|already told|already said|i said|how many times|fed up|irritat|annoy|frustrat|tired of|this is hard|so hard|taking too long)\b/i,
      /बार[- ]बार|फिर से गलत|काम नहीं|परेशान|थक गया|थक गई|पहले ही बताया|कितनी बार/u,
      /మళ్ళీ మళ్ళీ|మళ్లీ మళ్లీ|పని చేయడం లేదు|విసుగు|చిరాకు|ఇప్పటికే చెప్పాను|ఎన్ని సార్లు/u,
    ],
  },
  {
    emotion: 'worried',
    patterns: [
      /\b(worried|worry|scared|afraid|fear|nervous|anxious|tension|what if|make a mistake|rejected|rejection|panic)\b/i,
      /डर|चिंता|घबरा|टेंशन|गलती|रिजेक्ट|अस्वीकार|परेशानी/u,
      /భయం|భయ|ఆందోళన|టెన్షన్|తప్పు అవుతుందా|తిరస్కర|రిజెక్ట్/u,
    ],
  },
  {
    emotion: 'sad',
    patterns: [/\b(sad|hopeless|crying|lost my|no one helps|alone|helpless|depressed)\b/i, /उदास|दुखी|अकेला|असहाय|रो/u, /బాధ|దుఃఖ|ఒంటరి|నిస్సహాయ/u],
  },
  {
    emotion: 'urgent',
    patterns: [
      /\b(urgent|urgently|quick|quickly|fast|hurry|asap|immediately|right now|today itself|deadline|last date|no time)\b/i,
      /जल्दी|तुरंत|आखिरी तारीख|अंतिम तिथि|समय नहीं/u,
      /తొందర|త్వరగా|వెంటనే|చివరి తేదీ|గడువు|సమయం లేదు/u,
    ],
  },
  {
    emotion: 'confused',
    patterns: [
      /\b(confus|don'?t understand|do not understand|didn'?t understand|not clear|what does .* mean|what is that|what do you mean|meaning|explain|i don'?t know|dont know|not sure|which one)\b|\?\s*\?/i,
      /समझ नहीं|समझा नहीं|मतलब|क्या है ये|पता नहीं|कौन सा/u,
      /అర్థం కాలేదు|అర్థం కావడం లేదు|అంటే ఏమిటి|తెలియదు/u,
    ],
  },
  {
    emotion: 'happy',
    patterns: [/\b(thanks|thank you|great|awesome|nice|good job|wonderful|happy|perfect|super)\b/i, /धन्यवाद|शुक्रिया|बढ़िया|बहुत अच्छा/u, /ధన్యవాదాలు|థ్యాంక్స్|బాగుంది|సూపర్/u],
  },
]

export function detectEmotion(message: string, previousUserMessages: string[] = []): Emotion {
  const current = message || ''
  for (const rule of RULES) {
    if (rule.patterns.some((p) => p.test(current))) return rule.emotion
  }
  // Repeated failures / short repeated messages are a frustration signal even without words.
  const recent = previousUserMessages.slice(-2).map((m) => m.trim().toLowerCase())
  if (recent.length === 2 && recent.every((m) => m && m === current.trim().toLowerCase())) return 'frustrated'
  if (/!{2,}/.test(current)) return 'frustrated'
  return 'neutral'
}

export function normalizeEmotion(value: unknown, fallback: Emotion = 'neutral'): Emotion {
  const v = typeof value === 'string' ? value.toLowerCase().trim() : ''
  return (EMOTIONS as readonly string[]).includes(v) ? (v as Emotion) : fallback
}

/**
 * Combine the model's label with the lexicon. Strong negative signals from the lexicon win
 * (models often under-report frustration); otherwise the model decides.
 */
export function mergeEmotion(modelLabel: unknown, lexicon: Emotion): Emotion {
  const model = normalizeEmotion(modelLabel, 'neutral')
  const strong: Emotion[] = ['angry', 'frustrated', 'worried', 'sad', 'urgent']
  if (strong.includes(lexicon) && !strong.includes(model)) return lexicon
  return model === 'neutral' ? lexicon : model
}
