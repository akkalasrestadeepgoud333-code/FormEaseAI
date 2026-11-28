_LANGUAGE_CODES = {
    "en": "en",
    "english": "en",
    "te": "te",
    "telugu": "te",
    "hi": "hi",
    "hindi": "hi",
}

_MARKERS = {
    "frustrated": {
        "en": ["frustrated", "fed up", "not working", "nothing works", "again and again", "why won't", "this is wrong", "angry"],
        "te": ["చిరాకు", "పని చేయడం లేదు", "ఏదీ పని చేయడం లేదు", "మళ్లీ మళ్లీ", "తప్పుగా ఉంది", "కోపం"],
        "hi": ["परेशान", "काम नहीं कर रहा", "कुछ काम नहीं कर रहा", "बार-बार", "गलत हो रहा", "गुस्सा"],
    },
    "worried": {
        "en": ["worried", "scared", "afraid", "anxious", "nervous", "what if", "will i", "deadline", "running out of time"],
        "te": ["భయం", "చింతిస్తున్నాను", "ఆందోళన", "ఒత్తిడి", "ఏమైతే", "గడువు", "సమయం లేదు"],
        "hi": ["चिंता", "डर", "घबरा", "परेशानी", "क्या होगा", "अवधि", "समय कम"],
    },
    "confused": {
        "en": ["confused", "don't understand", "do not understand", "what do you mean", "not clear", "explain", "say again", "repeat"],
        "te": ["గందరగోళం", "అర్థం కాలేదు", "ఏమిటి", "సులభంగా చెప్పండి", "మళ్లీ చెప్పండి"],
        "hi": ["भ्रम", "समझ नहीं आया", "क्या मतलब", "स्पष्ट नहीं", "आसान भाषा में", "फिर से बोलें"],
    },
    "rushed": {
        "en": ["hurry", "urgent", "quickly", "asap", "right now", "i am late", "today only"],
        "te": ["తొందరగా", "అత్యవసరం", "వెంటనే", "ఆలస్యం అయ్యింది", "నేడే"],
        "hi": ["जल्दी", "तुरंत", "अभी", "देर हो गई", "आज ही"],
    },
    "happy": {
        "en": ["thank you", "thanks", "great", "perfect", "wonderful", "helpful", "good"],
        "te": ["ధన్యవాదాలు", "బాగుంది", "చాలా సంతోషం", "సహాయకరంగా ఉంది"],
        "hi": ["धन्यवाद", "बहुत अच्छा", "खुशी हुई", "मददगार"],
    },
    "hesitant": {
        "en": ["not sure", "maybe", "i think", "is it correct", "can you check", "please verify"],
        "te": ["ఖచ్చితంగా తెలీదు", "బహుశా", "అనుకుంటున్నాను", "సరిగ్గా ఉందా", "తనిఖీ చేయండి"],
        "hi": ["यकीन नहीं", "शायद", "लगता है", "क्या यह सही है", "जाँच करें"],
    },
}

_ACKNOWLEDGEMENTS = {
    "en": {
        "neutral": "",
        "frustrated": "I am sorry this has been difficult. Let me make it simpler and fix it one step at a time.",
        "worried": "Please take a breath. Nothing is submitted automatically, and we will go one careful step at a time.",
        "confused": "That is completely fine. I will explain it in a simpler way.",
        "rushed": "I will keep this short and focus on the most important step first.",
        "happy": "I am glad this is helping.",
        "hesitant": "Let us check it together. Nothing is final until you confirm it.",
    },
    "te": {
        "neutral": "",
        "frustrated": "ఇది కష్టంగా ఉన్నందుకు చింతిస్తున్నాను. దీన్ని సులభతరం చేసి ఒక దశ వద్ద పరిష్కరిద్దాం.",
        "worried": "దయచేసి కొంచెం సమస్తంగా ఉండండి. ఏదీ స్వయంచాలకంగా సమర్పించబడదు. ఒక దశ వద్ద ముందుకు వెళ్దాం.",
        "confused": "పర్వాలేదు. దీన్ని మరింత సులభంగా వివరిస్తాను.",
        "rushed": "క్లుప్తంగా చెబుతాను. ముఖ్యమైన దశను ముందుకు తీసుకుందాం.",
        "happy": "ఇది మీకు సహాయం చేయడం నాకు సంతోషం.",
        "hesitant": "దీన్ని కలిసి తనిఖీ చేద్దాం. మీరు ధృవీకరించే వరకు ఏదీ ఖరారు కాదు.",
    },
    "hi": {
        "neutral": "",
        "frustrated": "मुझे खेद है कि यह कठिन रहा। मैं इसे आसान बनाकर एक-एक चरण में ठीक करूँगा।",
        "worried": "कृपया थोड़ा संभलें। कुछ भी स्वतः जमा नहीं होता। हम एक सावधान चरण पर आगे बढ़ेंगे।",
        "confused": "कोई बात नहीं। मैं इसे और आसान भाषा में समझाऊँगा।",
        "rushed": "मैं संक्षेप में बताऊँगा और सबसे महत्वपूर्ण चरण पहले रखूँगा।",
        "happy": "मुझे खुशी है कि यह मदद कर रहा है।",
        "hesitant": "आइए इसे साथ मिलकर जाँचें। आपकी पुष्टि तक कुछ भी अंतिम नहीं है।",
    },
}

_TONES = {
    "neutral": "Friendly, concise and practical.",
    "frustrated": "Calm, accountable and apologetic. Give one clear next action and avoid defensiveness.",
    "worried": "Reassuring and safety-first. Remind the user that nothing is submitted automatically.",
    "confused": "Very simple, step-by-step, with a short example and no jargon.",
    "rushed": "Brief and prioritised. State what matters now and what can wait.",
    "happy": "Warm, appreciative and brief.",
    "hesitant": "Confidence-building. Ask for confirmation and stay grounded in the visible field hint.",
}

_PACE = {
    "neutral": 1,
    "frustrated": 0.88,
    "worried": 0.86,
    "confused": 0.84,
    "rushed": 1.08,
    "happy": 1.02,
    "hesitant": 0.92,
}


def normalize_language(language: str) -> str:
    return _LANGUAGE_CODES.get((language or "English").strip().lower(), "en")


def detect_emotion(text: str, language: str = "English") -> dict:
    code = normalize_language(language)
    lowered = (text or "").lower()
    scores = {name: 0 for name in _MARKERS}
    matched: list[str] = []

    for name, groups in _MARKERS.items():
        markers = list(dict.fromkeys(groups.get(code, []) + groups["en"]))
        for marker in markers:
            if marker.lower() in lowered:
                scores[name] += 1
                matched.append(marker)

    emotion = max(scores, key=scores.get)
    if scores[emotion] == 0:
        emotion = "neutral"

    confidence = 0.62 if emotion == "neutral" else min(0.98, 0.58 + scores[emotion] * 0.14)
    return {
        "emotion": emotion,
        "confidence": round(confidence, 2),
        "tone": _TONES[emotion],
        "pace": _PACE[emotion],
        "ack": _ACKNOWLEDGEMENTS[code][emotion],
        "signals": matched[:6],
    }
