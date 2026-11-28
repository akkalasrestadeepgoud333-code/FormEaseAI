import json
import os
import re
import time
import urllib.request

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3.2:3b")
BASE_MODELS = ["llama3.2:3b", "qwen2.5:3b", "gemma2:2b"]


def _model_list(value: str) -> list[str]:
    return list(dict.fromkeys(item.strip() for item in value.split(",") if item.strip()))


PREFERRED_MODELS = _model_list(os.getenv("OLLAMA_MODELS", ",".join(BASE_MODELS))) or BASE_MODELS
_MODEL_CACHE: list[str] | None = None
_MODEL_CACHE_AT = 0.0

SOURCE_TITLES = {
    "English": "Official sources",
    "Telugu": "అధికారిక వనరులు",
    "Hindi": "आधिकारिक स्रोत",
}
FALLBACK_INTRO = {
    "English": "I found official guidance for this application. Review the points below and confirm the current requirements on the official portal.",
    "Telugu": "ఈ దరఖాస్తుకు అధికారిక మార్గదర్శకత్వం కనుక్కున్నాను. దింటి వివరాలు చదివి, ప్రస్తుత అవసరాలను అధికారిక పోర్టల్\u200cలో ధృవీకరించండి.",
    "Hindi": "मुझे इस आवेदन के लिए आधिकारिक मार्गदर्शन मिला। नीचे दिए गए बिंदुओं को देखें और वर्तमान आवश्यकताओं को आधिकारिक पोर्टल पर सत्यापित करें।",
}
FALLBACK_NOTE = {
    "English": "This answer uses official-source links only. Fees, dates and state rules can change, so verify before acting.",
    "Telugu": "ఈ సమాధానం అధికారిక వనరుల లింకులను మాత్రమే ఉపయోగిస్తుంది. ఫీజులు, తేదీలు మరియు రాష్ట్ర నియమాలు మారవచ్చు కాబట్టి చర్య తీసుకునే ముందు ధృవీకరించండి.",
    "Hindi": "यह उत्तर केवल आधिकारिक स्रोतों के लिंक पर आधारित है। शुल्क, तारीखें और राज्य नियम बदल सकते हैं, इसलिए कार्य करने से पहले सत्यापित करें।",
}
FALLBACK_SUGGESTIONS = {
    "English": ["What documents do I need?", "How do I apply?", "Which official portal should I use?"],
    "Telugu": ["నాకు ఏ పత్రాలు కావాలి?", "ఎలా దరఖాస్తు చేయాలి?", "ఏ అధికారిక పోర్టల్ ఉపయోగించాలి?"],
    "Hindi": ["मुझे किन दस्तावेज़ों की ज़रूरत है?", "आवेदन कैसे करूँ?", "कौन-सा आधिकारिक पोर्टल इस्तेमाल करूँ?"],
}
FALLBACK_SECTION_TITLES = {
    "English": "Official guidance",
    "Telugu": "అధికారిక మార్గదర్శకత్వం",
    "Hindi": "आधिकारिक मार्गदर्शन",
}
SOURCE_LANGUAGE_NOTES = {
    "English": "Official pages may be in English. Verify current requirements before acting.",
    "Telugu": "అధికారిక పేజీలు ఆంగ్లంలో ఉండవచ్చు. చర్య తీసుకునే ముందు ప్రస్తుత అవసరాలను ధృవీకరించండి.",
    "Hindi": "आधिकारिक पृष्ठ अंग्रेज़ी में हो सकते हैं। कार्य करने से पहले वर्तमान आवश्यकताएँ सत्यापित करें।",
}
SOURCE_FALLBACK_ITEMS = {
    "English": "Open the official source links listed below.",
    "Telugu": "కింద ఇచ్చిన అధికారిక వనరుల లింకులు తెరవండి.",
    "Hindi": "नीचे दिए गए आधिकारिक स्रोत लिंक खोलें।",
}
LANGUAGE_INSTRUCTIONS = {
    "English": "Write every string in English.",
    "Telugu": "CRITICAL: Write every string in Telugu only. Do not use English sentences. English is allowed only inside URLs and proper nouns.",
    "Hindi": "CRITICAL: Write every string in Hindi only. Do not use English sentences. English is allowed only inside URLs and proper nouns.",
}
TARGET_SCRIPTS = {
    "Telugu": re.compile(r"[\u0c00-\u0c7f]"),
    "Hindi": re.compile(r"[\u0900-\u097f]"),
}


def normalize_language(language: str) -> str:
    return language if language in SOURCE_TITLES else "English"


def uses_target_language(value: str, language: str) -> bool:
    if language == "English":
        return True
    pattern = TARGET_SCRIPTS.get(language)
    return bool(pattern and pattern.search(value))


def available_models(refresh: bool = False) -> list[str]:
    global _MODEL_CACHE, _MODEL_CACHE_AT
    now = time.time()
    if not refresh and _MODEL_CACHE is not None and now - _MODEL_CACHE_AT < 30:
        return list(_MODEL_CACHE)
    try:
        request = urllib.request.Request(f"{OLLAMA_URL}/api/tags", method="GET")
        with urllib.request.urlopen(request, timeout=4) as response:
            data = json.loads(response.read().decode("utf-8"))
        names = [str(item.get("name", "")).strip() for item in data.get("models", [])]
        _MODEL_CACHE = list(dict.fromkeys(name for name in names if name))
    except Exception:
        _MODEL_CACHE = _MODEL_CACHE or []
    _MODEL_CACHE_AT = now
    return list(_MODEL_CACHE or [])


def ranked_models(language: str = "English", preferred: str | None = None) -> list[str]:
    selected = normalize_language(language)
    order: list[str] = []
    if preferred and preferred.strip():
        order.append(preferred.strip())
    if selected in {"Telugu", "Hindi"}:
        order.extend(["qwen2.5:3b", "llama3.2:3b", "gemma2:2b"])
    else:
        order.extend(PREFERRED_MODELS)
    order.extend(PREFERRED_MODELS)
    order.append(OLLAMA_MODEL)
    return list(dict.fromkeys(order))


def active_model(language: str = "English", preferred: str | None = None) -> str:
    installed = set(available_models())
    for candidate in ranked_models(language, preferred):
        if not installed or candidate in installed:
            return candidate
    return OLLAMA_MODEL


def model_status(language: str = "English", preferred: str | None = None) -> dict:
    installed = available_models()
    return {
        "active": active_model(language, preferred),
        "configured": OLLAMA_MODEL,
        "available": installed,
        "preferred": ranked_models(language, preferred),
        "engine": "ollama",
    }


def source_urls(sources: str) -> list[str]:
    urls: list[str] = []
    for line in sources.splitlines():
        match = re.search(r"https?://\S+", line)
        if match and match.group(0) not in urls:
            urls.append(match.group(0))
    return urls


def source_section(language: str, sources: str) -> dict:
    items = source_urls(sources) or [SOURCE_FALLBACK_ITEMS[language]]
    return {"title": SOURCE_TITLES[language], "items": items}


def build_prompt(
    message: str,
    language: str,
    context: str,
    sources: str,
    tone_hint: str = "",
    history: list[dict] | None = None,
) -> str:
    language = normalize_language(language)
    history_lines = []
    for item in (history or [])[-6:]:
        if not isinstance(item, dict):
            continue
        role = str(item.get("role", "user"))
        text = str(item.get("text", ""))[:300].replace("\n", " ")
        if text:
            history_lines.append(f"{role}: {text}")
    history_text = "\n".join(history_lines)
    return (
        "You are FormEase AI, a calm, empathetic guide for Indian government and financial applications. "
        "Never claim that a form or application was submitted. "
        f"{LANGUAGE_INSTRUCTIONS[language]} "
        f"Selected reply language: {language}. "
        f"Tone: {tone_hint or 'Friendly, concise and practical.'} "
        "Use only the official context below. "
        "Do not invent fees, deadlines, eligibility rules or document requirements. "
        "When the context states an exact fee, answer with that amount and any stated conditions in the first section. "
        "Never reply only with 'check the official portal' when the context already contains the answer. "
        "If the context does not answer the question, say what is known from the context and direct the user to the listed official source. "
        "Be concise and practical. Keep the note short: name the official source basis and say amounts or rules can change. Do not tell the user to check the portal instead of answering. "
        "Return JSON only with this exact shape: "
        '{"intro":"string","sections":[{"title":"string","items":["string"]}],"note":"string","suggested":["string","string","string"]}. '
        "Include a section with the source URLs.\n\n"
        f"Recent conversation:\n{history_text or 'none'}\n\n"
        f"User question: {message}\n\n"
        f"Official context:\n{context}\n\n"
        f"Source URLs:\n{sources}"
    )


def call_ollama_with_model(
    prompt: str,
    language: str = "English",
    model: str | None = None,
    options: dict | None = None,
    timeout: int = 25,
) -> tuple[str, str]:
    candidates = ranked_models(language, model)
    installed = set(available_models())
    if installed:
        usable = [name for name in candidates if name in installed]
        candidates = usable or [active_model(language, model)]
    seen: set[str] = set()
    candidates = [name for name in candidates if not (name in seen or seen.add(name))]
    last_error: Exception | None = None

    for name in candidates:
        payload = {
            "model": name,
            "prompt": prompt,
            "stream": False,
            "format": "json",
            "keep_alive": "10m",
            "options": options or {"temperature": 0.2, "num_ctx": 2048},
        }
        request = urllib.request.Request(
            f"{OLLAMA_URL}/api/generate",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
        )
        for attempt in range(2):
            try:
                with urllib.request.urlopen(request, timeout=timeout) as response:
                    data = json.loads(response.read().decode("utf-8"))
                return str(data["response"]), name
            except Exception as exc:
                last_error = exc
                if attempt == 0:
                    time.sleep(0.8)
    raise RuntimeError(f"Ollama request failed for {', '.join(candidates)}: {last_error}")


def call_ollama(prompt: str, language: str = "English", model: str | None = None) -> str:
    return call_ollama_with_model(prompt, language=language, model=model)[0]


def clean_raw(raw: str) -> str:
    text = raw.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines)
    return text.strip()


def sanitize_reply(data: dict, raw: str, sources: str, language: str, model: str | None = None) -> dict:
    language = normalize_language(language)
    intro_value = str(data.get("intro") or clean_raw(raw)).strip()
    intro = intro_value if uses_target_language(intro_value, language) else FALLBACK_INTRO[language]

    sections = []
    for section in data.get("sections", []):
        if not isinstance(section, dict):
            continue
        title = str(section.get("title") or "").strip()
        items = section.get("items")
        if not isinstance(items, list):
            continue
        cleaned_items = []
        for item in items:
            value = str(item).strip()
            if value and (value.startswith("http") or uses_target_language(value, language)):
                cleaned_items.append(value)
        if not title or not cleaned_items:
            continue
        if not uses_target_language(title, language):
            title = FALLBACK_SECTION_TITLES[language]
        sections.append({"title": title, "items": cleaned_items})

    note_value = str(data.get("note") or FALLBACK_NOTE[language]).strip()
    note = note_value if uses_target_language(note_value, language) else FALLBACK_NOTE[language]

    suggested_value = data.get("suggested")
    if not isinstance(suggested_value, list) or not suggested_value:
        suggested_value = FALLBACK_SUGGESTIONS[language]
    suggested = []
    for item in suggested_value:
        value = str(item).strip()
        if value and uses_target_language(value, language):
            suggested.append(value)
    suggested = suggested[:4] or FALLBACK_SUGGESTIONS[language]

    existing = {
        item.lower()
        for section in sections
        for item in section["items"]
        if item.startswith("http")
    }
    missing = [url for url in source_urls(sources) if url.lower() not in existing]
    if missing:
        sections.append({"title": SOURCE_TITLES[language], "items": missing})
    if not sections:
        sections.append(source_section(language, sources))

    return {
        "language": language,
        "intro": intro,
        "sections": sections,
        "note": note,
        "suggested": suggested,
        "engine": "ollama+rag",
        "model": model,
    }


def generate_reply(
    message: str,
    language: str,
    context: str,
    sources: str,
    model: str | None = None,
    tone_hint: str = "",
    history: list[dict] | None = None,
) -> dict:
    language = normalize_language(language)
    prompt = build_prompt(message, language, context, sources, tone_hint, history)
    raw, used_model = call_ollama_with_model(prompt, language=language, model=model)
    try:
        data = json.loads(clean_raw(raw))
    except json.JSONDecodeError:
        data = {"intro": clean_raw(raw)}
    if not isinstance(data, dict):
        data = {"intro": clean_raw(raw)}
    return sanitize_reply(data, raw, sources, language, used_model)


def fallback_reply(records: list[dict], language: str) -> dict:
    language = normalize_language(language)
    sources = "\n".join(f"- {record['source_title']}: {record['source_url']}" for record in records)
    return {
        "language": language,
        "intro": FALLBACK_INTRO[language],
        "sections": [source_section(language, sources)],
        "note": f"{FALLBACK_NOTE[language]} {SOURCE_LANGUAGE_NOTES[language]}",
        "suggested": FALLBACK_SUGGESTIONS[language],
        "engine": "rag-only",
        "model": None,
    }


def fallback_agent_guidance(field_label: str, field_hint: str, language: str) -> str:
    language = normalize_language(language)
    hint = f" {field_hint.strip()}" if field_hint and field_hint.strip() else ""
    if language == "Telugu":
        return f"ఈ ఫీల్డ్ {field_label} కోసం అడుగుతుంది.{hint} మీరు సాధారణ భాషలో సమాధానం చెప్పవచ్చు."
    if language == "Hindi":
        return f"यह फ़ील्ड {field_label} के लिए पूछता है।{hint} आप अपने शब्दों में उत्तर दे सकते हैं।"
    return f"This field asks for {field_label}.{hint} You can answer in your own words."


def generate_agent_guidance(
    message: str,
    field_label: str,
    field_hint: str,
    form_title: str,
    language: str,
    tone_hint: str = "",
    model: str | None = None,
) -> dict:
    language = normalize_language(language)
    fallback = fallback_agent_guidance(field_label, field_hint, language)
    prompt = (
        "You are FormEase AI, a calm form field guide. "
        f"{LANGUAGE_INSTRUCTIONS[language]} "
        "Explain only the visible field label and hint. "
        "Do not invent eligibility, fees, deadlines or document rules. "
        "Never say anything was submitted. "
        f"Tone: {tone_hint or 'Friendly, simple and practical.'} "
        "Return JSON only with this exact shape: {\"text\":\"string\"}. "
        "Use one or two short sentences.\n\n"
        f"Form: {form_title}\n"
        f"Field label: {field_label}\n"
        f"Field hint: {field_hint}\n"
        f"User question: {message}\n"
    )
    try:
        raw, used_model = call_ollama_with_model(
            prompt,
            language=language,
            model=model,
            options={"temperature": 0.15, "num_ctx": 1024, "num_predict": 160},
            timeout=18,
        )
        try:
            data = json.loads(clean_raw(raw))
        except json.JSONDecodeError:
            data = {}
        value = str(data.get("text", "") if isinstance(data, dict) else "").strip()
        if not value or not uses_target_language(value, language):
            value = fallback
        return {"text": value, "engine": "ollama-guidance", "model": used_model}
    except Exception:
        return {"text": fallback, "engine": "local-guidance", "model": None}


def classify_form_intent(
    message: str,
    fields: list[dict],
    language: str = "English",
    model: str | None = None,
) -> dict:
    labels = "\n".join(
        f"- {item.get('id', '')}: {item.get('label', '')}" for item in fields if item.get("id")
    )
    prompt = (
        "You are the intent router for a local form-filling assistant. "
        "Classify the user's message for a form conversation. "
        "Return JSON only with this exact shape: "
        "{\"intent\":\"answer|switch|navigation|review|unknown\",\"field_id\":\"\"}. "
        "Use intent switch when the user corrects the assistant or asks for a different field, "
        "including phrases like you forgot date of birth or change my address. "
        "Use intent navigation for go back, previous field, next field, or skip. "
        "Use intent review for review, check my answers, or confirm. "
        "Use intent answer when the user is simply giving the value for the field just asked. "
        "field_id must be exactly one of the listed ids or an empty string. "
        "The intent token must be English even when the user writes in Telugu or Hindi.\n\n"
        f"Fields:\n{labels}\n"
        f"User message: {message}\n"
    )
    try:
        raw, used_model = call_ollama_with_model(
            prompt,
            language="English",
            model=model,
            options={"temperature": 0.05, "num_ctx": 768, "num_predict": 80},
            timeout=8,
        )
        data = json.loads(clean_raw(raw))
        if not isinstance(data, dict):
            data = {}
        intent = str(data.get("intent", "unknown")).strip().lower()
        if intent not in {"answer", "switch", "navigation", "review", "unknown"}:
            intent = "unknown"
        field_id = str(data.get("field_id", "") or "").strip()
        valid_ids = {str(item.get("id", "")) for item in fields}
        if field_id not in valid_ids:
            field_id = ""
        return {"intent": intent, "field_id": field_id, "model": used_model}
    except Exception:
        return {"intent": "unknown", "field_id": "", "model": None}
