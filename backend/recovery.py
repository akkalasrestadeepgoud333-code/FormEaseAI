import hashlib
import json
import os
import re
import shutil
import uuid
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any

from backend import db, features, forms, rag

LANGUAGES = {"English", "Telugu", "Hindi"}
DRAFT_STATES = ("editing", "saving", "draft saved", "incomplete", "ready", "submitted")
RECEIPT_STATUSES = ("unconfirmed", "needs_acknowledgement", "confirmed")

FIELD_GUIDE = {
    "full_name": {
        "where": "Use the exact name printed on your identity proof.",
        "variants": ["Name as printed", "Given name then surname", "Initial with dot"],
    },
    "date_of_birth": {
        "where": "Copy the date from your birth certificate, school record or identity proof.",
        "variants": ["DD/MM/YYYY", "DD-MM-YYYY", "date spelled in words"],
    },
    "address": {
        "where": "Use the address shown on your current address proof.",
        "variants": ["Full postal address", "House and street first", "PIN code at the end"],
    },
    "mobile": {
        "where": "Use the number that can receive OTP or messages.",
        "variants": ["10 digits", "country code plus 10 digits"],
    },
    "aadhaar_number": {
        "where": "Read the 12-digit number from your Aadhaar card.",
        "variants": ["12 continuous digits", "4-4-4 spaced digits"],
    },
    "pan": {
        "where": "Read the ten-character number from your PAN card.",
        "variants": ["Uppercase PAN", "Lowercase PAN on printed forms"],
    },
    "father_name": {
        "where": "Use the name exactly as printed on the supporting proof.",
        "variants": ["Full name", "Initial and surname"],
    },
    "business_name": {
        "where": "Use the legal business name from registration or PAN.",
        "variants": ["Legal name", "Trading name if the form allows it"],
    },
}

ERROR_RULES = [
    {
        "patterns": ["upload rejected", "document rejected", "file too large", "blurry", "screenshot", "edited document"],
        "cause": {
            "en": "The uploaded file may be unclear, cropped, compressed, edited or larger than the portal allows.",
            "te": "అప్\u200cలోడ్ చేసిన ఫైల్ అస్పష్టంగా, కత్తిరించబడి, కుదించబడి, మార్చబడి లేదా పరిమితి కంటే పెద్దగా ఉండవచ్చు.",
            "hi": "अपलोड की गई फ़ाइल अस्पष्ट, कटी हुई, संपीड़ित, संपादित या अनुमति से बड़ी हो सकती है।",
        },
        "action": {
            "en": "Make a fresh scan at 300 DPI, keep all four corners visible, avoid screenshots, and check the portal file-size limit.",
            "te": "300 DPIతో కొత్త స్కాన్ తీసుకోండి, నాలుగు మూలలూ కనిపించేలా చూడండి, స్క్రీన్\u200cషాట్లు వద్దు, ఫైల్ పరిమాణ పరిమితి చూడండి.",
            "hi": "300 DPI पर नया स्कैन लें, चारों कोने दिखें, स्क्रीनशॉट न दें, और फ़ाइल आकार सीमा देखें।",
        },
        "confidence": "high",
    },
    {
        "patterns": ["name mismatch", "legal name", "initial", "punctuation", "different name"],
        "cause": {
            "en": "The form text and proof text differ in name order, initials, dots, spaces or hyphenation.",
            "te": "ఫారమ్ మరియు పత్రంలోని పేరులో క్రమం, ఇనిషియల్స్, చుక్కలు, ఖాళీలు లేదా హైఫన్ భిన్నంగా ఉన్నాయి.",
            "hi": "फ़ॉर्म और प्रमाण में नाम का क्रम, इनिशियल, बिंदु, रिक्त स्थान या हाइफ़न अलग है।",
        },
        "action": {
            "en": "Compare character by character with the proof. Use the exact printed order and punctuation, or request a correction before resubmitting.",
            "te": "పత్రంతో అక్షరాల వారీగా పోల్చండి. ముద్రించిన క్రమం మరియు చిహ్నాలనే వాడండి లేదా ముందుగా సరిదిద్దాలని అడగండి.",
            "hi": "प्रमाण से अक्षर-दर-अक्षर तुलना करें। छपा हुआ क्रम और विराम चिह्न इस्तेमाल करें या पहले सुधार माँगें।",
        },
        "confidence": "high",
    },
    {
        "patterns": ["date format", "dob", "date of birth", "19xx", "invalid date"],
        "cause": {
            "en": "The date is in a different format or is not a valid calendar date.",
            "te": "తేదీ ఇతర ఫార్మాట్\u200cలో ఉంది లేదా చెల్లుబాటు అయ్యే తేదీ కాదు.",
            "hi": "तारीख अलग प्रारूप में है या मान्य कैलेंडर तारीख नहीं है।",
        },
        "action": {
            "en": "Convert the date to the format requested by the form and check day, month and year before saving.",
            "te": "ఫారమ్ కోరిన ఫార్మాట్\u200cలోకి తేదీని మార్చి, భద్రపరిచే ముందు రోజు, నెల, సంవత్సరం తనిఖీ చేయండి.",
            "hi": "तारीख को फ़ॉर्म के माँगे गए प्रारूप में बदलें और सहेजने से पहले दिन, महीना और वर्ष जाँचें।",
        },
        "confidence": "high",
    },
    {
        "patterns": ["liveness", "video kyc", "face mismatch", "selfie"],
        "cause": {
            "en": "The face capture did not meet the verification tool's lighting, movement or framing rules.",
            "te": "ముఖ చిత్రం వెలుగు, కదలిక లేదా ఫ్రేమింగ్ నియమాలకు సరిపోలేదు.",
            "hi": "चेहरे की तस्वीर प्रकाश, हरकत या फ्रेमिंग के नियमों के अनुसार नहीं थी।",
        },
        "action": {
            "en": "Retry only after reading the portal instructions: use even light, remove glare, keep your face inside the frame and follow the prompts exactly.",
            "te": "పోర్టల్ సూచనలు చదివిన తర్వాతే మళ్లీ ప్రయత్నించండి: సమాన వెలుగు, ప్రతిబింబం లేకుండా, ముఖం ఫ్రేమ్\u200cలో ఉంచి సూచనలు పాటించండి.",
            "hi": "पोर्टल के निर्देश पढ़कर ही दोबारा प्रयास करें: समान प्रकाश, चमक न हो, चेहरा फ़्रेम में रखें और निर्देशों का पालन करें।",
        },
        "confidence": "medium",
    },
    {
        "patterns": ["ifsc", "26as", "ais mismatch", "bank details"],
        "cause": {
            "en": "A financial identifier does not match across the form and the supporting record.",
            "te": "ఫారమ్ మరియు పత్రంలోని ఆర్థిక గుర్తింపు వివరాలు సరిపోలడం లేదు.",
            "hi": "फ़ॉर्म और समर्थन रिकॉर्ड में वित्तीय पहचान विवरण मेल नहीं खाते।",
        },
        "action": {
            "en": "Copy the identifier from the latest official record and recheck every digit before any new submission.",
            "te": "తాజా అధికారిక రికార్డ్ నుండి గుర్తింపు సంఖ్యను కాపీ చేసి, కొత్త సమర్పణకు ముందు ప్రతి అంకె తనిఖీ చేయండి.",
            "hi": "नवीनतम आधिकारिक रिकॉर्ड से पहचान संख्या कॉपी करें और नए जमा करने से पहले हर अंक जाँचें।",
        },
        "confidence": "medium",
    },
    {
        "patterns": ["otp", "mobile number", "phone verification"],
        "cause": {
            "en": "The OTP or registered mobile number could not be verified.",
            "te": "OTP లేదా నమోదిత మొబైల్ నంబర్ ధృవీకరించబడలేదు.",
            "hi": "OTP या पंजीकृत मोबाइल नंबर सत्यापित नहीं हो सका।",
        },
        "action": {
            "en": "Confirm the registered number, check network and SMS filters, then request a fresh OTP from the official portal.",
            "te": "నమోదిత నంబర్ ధృవీకరించండి, నెట్\u200cవర్క్ మరియు SMS ఫిల్టర్లు చూడండి, అధికారిక పోర్టల్ నుండి కొత్త OTP అడగండి.",
            "hi": "पंजीकृत नंबर देखें, नेटवर्क और SMS फ़िल्टर जाँचें, फिर आधिकारिक पोर्टल से नया OTP माँगें।",
        },
        "confidence": "medium",
    },
    {
        "patterns": ["session expired", "timeout", "progress lost", "page refreshed"],
        "cause": {
            "en": "The portal session ended before the work was saved.",
            "te": "పని భద్రపరచబడే ముందు పోర్టల్ సెషన్ ముగిసిపోయింది.",
            "hi": "काम सहेजे जाने से पहले पोर्टल सत्र समाप्त हो गया।",
        },
        "action": {
            "en": "Keep this local draft as your source of truth, copy the exact step where you stopped, and resume from the official portal with the same values.",
            "te": "ఈ స్థానిక డ్రాఫ్ట్\u200cను మూలంగా ఉంచుకోండి, ఆగిపోయిన చోటు వివరాలు కాపీ చేసి, అదే విలువలతో అధికారిక పోర్టల్\u200cలో కొనసాగండి.",
            "hi": "इस स्थानीय ड्राफ़्ट को आधार मानें, जहाँ काम रुका था वह चरण कॉपी करें और वही मान लेकर आधिकारिक पोर्टल से फिर शुरू करें।",
        },
        "confidence": "high",
    },
    {
        "patterns": ["invalid arn", "invalid srn", "reference number", "acknowledgement number"],
        "cause": {
            "en": "The acknowledgement or reference number may be incomplete, mistyped or not yet active.",
            "te": "గ్రహణ లేదా రిఫరెన్స్ నంబర్ అసంపూర్ణంగా, తప్పుగా టైప్ అయి లేదా ఇంకా సక్రియం కాకపోవచ్చు.",
            "hi": "स्वीकृति या संदर्भ संख्या अधूरी, गलत टाइप की हुई या अभी सक्रिय नहीं हो सकती।",
        },
        "action": {
            "en": "Recopy the number from the acknowledgement, remove spaces carefully, and check the official tracking page before entering it again.",
            "te": "గ్రహణ పత్రం నుండి నంబర్ మళ్లీ కాపీ చేయండి, ఖాళీలు జాగ్రత్తగా తీసేయండి, మళ్లీ నమోదు చేసే ముందు అధికారిక ట్రాకింగ్ పేజీ చూడండి.",
            "hi": "स्वीकृति पत्र से नंबर दोबारा कॉपी करें, रिक्त स्थान सावधानी से हटाएँ और दोबारा डालने से पहले आधिकारिक ट्रैकिंग पेज देखें।",
        },
        "confidence": "medium",
    },
    {
        "patterns": ["payment failed", "fee", "challan", "transaction"],
        "cause": {
            "en": "The fee payment did not complete or the receipt is not linked to the application.",
            "te": "ఫీజు చెల్లింపు పూర్తి కాలేదు లేదా రసీదు దరఖాస్తుకు అనుసంధానం కాలేదు.",
            "hi": "शुल्क भुगतान पूरा नहीं हुआ या रसीद आवेदन से जुड़ी नहीं है।",
        },
        "action": {
            "en": "Check the bank or UPI receipt first. Only retry payment after confirming that no successful debit exists.",
            "te": "ముందుగా బ్యాంక్ లేదా UPI రసీదు చూడండి. విజయవంతమైన డెబిట్ లేదని ధృవీకరించిన తర్వాతే మళ్లీ చెల్లించండి.",
            "hi": "पहले बैंक या UPI रसीद देखें। सफल डेबिट न होने की पुष्टि के बाद ही भुगतान दोबारा करें।",
        },
        "confidence": "high",
    },
]


def normalize_language(language: str) -> str:
    return language if language in LANGUAGES else "English"


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def dumps(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False)


def loads(value: str | None, default: Any) -> Any:
    if not value:
        return default
    try:
        return json.loads(value)
    except json.JSONDecodeError:
        return default


def text_value(value: Any, limit: int = 2000) -> str:
    return str(value or "").strip()[:limit]


def hash_text(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()[:16].upper()


def rows_to_dicts(rows) -> list[dict]:
    return [dict(row) for row in rows]


def audit(user_id: str, event: str, detail: str) -> None:
    features.log_event(user_id, event, detail[:1000])


def draft_snapshot(row) -> dict:
    return {
        "id": row["id"],
        "title": row["title"],
        "form_key": row["form_key"],
        "values": loads(row["values_json"], {}),
        "state": row["state"],
        "language": row["language"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
        "duplicate_guard": row["state"] == "submitted",
    }


def save_draft(user_id: str, payload: dict) -> dict:
    form_key = text_value(payload.get("form_key"), 80)
    title = text_value(payload.get("title") or form_key, 160) or "Untitled draft"
    if not form_key:
        raise ValueError("Form type is required")
    state = text_value(payload.get("state") or "editing", 40)
    if state not in DRAFT_STATES:
        raise ValueError("Unsupported draft state")
    values = payload.get("values") or {}
    if not isinstance(values, dict):
        raise ValueError("Values must be an object")
    language = normalize_language(text_value(payload.get("language"), 20))
    draft_id = text_value(payload.get("id"), 80)
    timestamp = now()
    with db.connect() as connection:
        existing = None
        if draft_id:
            existing = connection.execute(
                "SELECT id FROM recovery_drafts WHERE id = ? AND user_id = ?",
                (draft_id, user_id),
            ).fetchone()
            if not existing:
                raise ValueError("Draft not found")
        if state == "submitted":
            duplicate = connection.execute(
                """
                SELECT id FROM recovery_drafts
                WHERE user_id = ? AND state = 'submitted' AND title = ? AND form_key = ? AND id <> ?
                """,
                (user_id, title, form_key, draft_id),
            ).fetchone()
            if duplicate:
                raise ValueError("A submitted draft already exists for this title and form; create a new draft or attach an acknowledgement")
        if existing:
            connection.execute(
                """
                UPDATE recovery_drafts
                SET title = ?, form_key = ?, values_json = ?, state = ?, language = ?, updated_at = ?
                WHERE id = ? AND user_id = ?
                """,
                (title, form_key, dumps(values), state, language, timestamp, draft_id, user_id),
            )
        else:
            draft_id = str(uuid.uuid4())
            connection.execute(
                """
                INSERT INTO recovery_drafts
                    (id, user_id, title, form_key, values_json, state, language, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (draft_id, user_id, title, form_key, dumps(values), state, language, timestamp, timestamp),
            )
        row = connection.execute(
            "SELECT * FROM recovery_drafts WHERE id = ? AND user_id = ?",
            (draft_id, user_id),
        ).fetchone()
    audit(user_id, "draft_autosaved", f"{draft_id}:{state}")
    return draft_snapshot(row)


def get_drafts(user_id: str) -> list[dict]:
    with db.connect() as connection:
        rows = connection.execute(
            "SELECT * FROM recovery_drafts WHERE user_id = ? ORDER BY updated_at DESC LIMIT 30",
            (user_id,),
        ).fetchall()
    return [draft_snapshot(row) for row in rows]


def export_draft(user_id: str, draft_id: str) -> dict:
    with db.connect() as connection:
        row = connection.execute(
            "SELECT * FROM recovery_drafts WHERE id = ? AND user_id = ?",
            (draft_id, user_id),
        ).fetchone()
        if not row:
            raise ValueError("Draft not found")
        reviews = connection.execute(
            "SELECT field, raw_value, corrected_value, confidence, status FROM ocr_reviews WHERE draft_id = ? AND user_id = ?",
            (draft_id, user_id),
        ).fetchall()
        receipts = connection.execute(
            "SELECT application, reference, sent_at, status FROM receipts WHERE notes LIKE ? AND user_id = ?",
            (f"%{draft_id}%", user_id),
        ).fetchall()
    result = draft_snapshot(row)
    result["ocr_reviews"] = rows_to_dicts(reviews)
    result["receipts"] = rows_to_dicts(receipts)
    result["notice"] = "Local record for your own recovery and review. It is not an official acknowledgement."
    return result


def line_for_value(text: str, value: str) -> str:
    for line in text.splitlines():
        if value and value.lower() in line.lower():
            return line.strip()[:240]
    return ""


def ocr_review(payload: dict) -> dict:
    text = text_value(payload.get("text"), 12000)
    if not text:
        raise ValueError("OCR text is required")
    boxes = payload.get("boxes") or []
    form_key = text_value(payload.get("form_key"), 80)
    if not form_key:
        form_key, _ = forms.infer_form_key(text)
    template = forms.get_template(form_key)
    if not template:
        raise ValueError("Choose a supported form type")
    language = normalize_language(text_value(payload.get("language"), 20))
    code = forms.language_code(language)
    values = forms.extract_values(text, template)
    items = []
    for field in template["fields"]:
        field_id = field["id"]
        value = values.get(field_id, "")
        if not value:
            continue
        confidence = 0.64
        if features.format_issue(field_id, value) is None and field_id in {"mobile", "date_of_birth", "aadhaar_number", "pan"}:
            confidence = 0.94
        elif line_for_value(text, value):
            confidence = 0.86
        for box in boxes:
            if isinstance(box, dict) and value.lower() in text_value(box.get("text"), 300).lower():
                confidence = max(confidence, float(box.get("confidence") or 0))
                break
        items.append(
            {
                "field": field_id,
                "label": field["labels"].get(code, field["labels"]["en"]),
                "raw_value": value,
                "value": value,
                "confidence": round(confidence, 2),
                "needs_review": confidence < 0.85,
                "source_line": line_for_value(text, value),
                "status": "pending",
            }
        )
    return {
        "language": language,
        "form_key": form_key,
        "title": template["title"].get(code, template["title"]["en"]),
        "items": items,
        "needs_review_count": sum(1 for item in items if item["needs_review"]),
        "disclaimer": "Confidence is a local review aid. Check every value against the original document before export.",
    }


def save_ocr_reviews(user_id: str, payload: dict) -> list[dict]:
    items = payload.get("items") or []
    if not isinstance(items, list):
        raise ValueError("Items must be a list")
    draft_id = text_value(payload.get("draft_id"), 80)
    saved = []
    with db.connect() as connection:
        for item in items:
            if not isinstance(item, dict):
                continue
            raw_value = text_value(item.get("raw_value") or item.get("value"), 500)
            corrected_value = text_value(item.get("corrected_value") or raw_value, 500)
            record_id = str(uuid.uuid4())
            status = "corrected" if corrected_value != raw_value else "accepted"
            connection.execute(
                """
                INSERT INTO ocr_reviews
                    (id, user_id, draft_id, field, raw_value, corrected_value, confidence, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    record_id,
                    user_id,
                    draft_id,
                    text_value(item.get("field"), 80),
                    raw_value,
                    corrected_value,
                    float(item.get("confidence") or 0),
                    status,
                    now(),
                ),
            )
            saved.append(
                {
                    "id": record_id,
                    "field": text_value(item.get("field"), 80),
                    "raw_value": raw_value,
                    "corrected_value": corrected_value,
                    "confidence": float(item.get("confidence") or 0),
                    "status": status,
                }
            )
    audit(user_id, "ocr_review_saved", str(len(saved)))
    return saved


def get_ocr_reviews(user_id: str) -> list[dict]:
    with db.connect() as connection:
        rows = connection.execute(
            "SELECT id, draft_id, field, raw_value, corrected_value, confidence, status, created_at FROM ocr_reviews WHERE user_id = ? ORDER BY created_at DESC LIMIT 50",
            (user_id,),
        ).fetchall()
    return rows_to_dicts(rows)


def generate_alias_variants(fact_key: str, value: str, language: str) -> list[dict]:
    value = text_value(value, 300)
    language = normalize_language(language)
    if not value:
        raise ValueError("Fact value is required")
    variants = [{"label": "As entered", "value": value}]
    if fact_key in {"full_name", "father_name", "business_name"}:
        parts = value.split()
        if len(parts) > 1:
            variants.append({"label": "Reversed order", "value": " ".join(reversed(parts))})
            initials = " ".join(f"{part[0]}." for part in parts[:-1])
            variants.append({"label": "Initials with dots", "value": f"{initials} {parts[-1]}"})
            variants.append({"label": "Initials without dots", "value": f"{initials.replace('.', '')} {parts[-1]}"})
        variants.append({"label": "Hyphens removed", "value": value.replace("-", " ")})
    elif fact_key == "date_of_birth":
        digits = re.sub(r"\D", "", value)
        if len(digits) >= 8:
            day, month, year = digits[:2], digits[2:4], digits[-4:]
            variants.append({"label": "Slash format", "value": f"{day}/{month}/{year}"})
            variants.append({"label": "Hyphen format", "value": f"{day}-{month}-{year}"})
            variants.append({"label": "Year first", "value": f"{year}-{month}-{day}"})
    elif fact_key == "mobile":
        digits = re.sub(r"\D", "", value)
        variants.append({"label": "Digits only", "value": digits})
        if len(digits) == 10:
            variants.append({"label": "Country code", "value": f"+91 {digits}"})
    elif fact_key == "aadhaar_number":
        digits = re.sub(r"\D", "", value)
        variants.append({"label": "Digits only", "value": digits})
        if len(digits) == 12:
            variants.append({"label": "Spaced groups", "value": f"{digits[:4]} {digits[4:8]} {digits[8:]}"})
    elif fact_key == "address":
        variants.append({"label": "Whitespace normalized", "value": re.sub(r"\s+", " ", value)})
    deduped = []
    seen = set()
    for variant in variants:
        key = variant["value"].lower()
        if key and key not in seen:
            seen.add(key)
            deduped.append(variant)
    return [{"fact_key": fact_key, "language": language, **item} for item in deduped]


def save_aliases(user_id: str, payload: dict) -> list[dict]:
    fact_key = text_value(payload.get("fact_key"), 80)
    if not fact_key:
        raise ValueError("Fact key is required")
    variants = payload.get("variants") or []
    if not isinstance(variants, list) or not variants:
        raise ValueError("At least one variant is required")
    saved = []
    with db.connect() as connection:
        for variant in variants:
            if not isinstance(variant, dict):
                continue
            value = text_value(variant.get("value"), 300)
            if not value:
                continue
            record_id = str(uuid.uuid4())
            label = text_value(variant.get("label"), 80) or "Variant"
            locale = text_value(variant.get("language"), 20) or "en"
            connection.execute(
                """
                INSERT INTO alias_variants (id, user_id, fact_key, label, value, locale, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (record_id, user_id, fact_key, label, value, locale, now()),
            )
            saved.append({"id": record_id, "fact_key": fact_key, "label": label, "value": value, "locale": locale})
    audit(user_id, "alias_variants_saved", f"{fact_key}:{len(saved)}")
    return saved


def get_aliases(user_id: str) -> list[dict]:
    with db.connect() as connection:
        rows = connection.execute(
            "SELECT id, fact_key, label, value, locale, created_at FROM alias_variants WHERE user_id = ? ORDER BY created_at DESC LIMIT 50",
            (user_id,),
        ).fetchall()
    return rows_to_dicts(rows)


def delete_alias(user_id: str, alias_id: str) -> None:
    with db.connect() as connection:
        connection.execute("DELETE FROM alias_variants WHERE id = ? AND user_id = ?", (alias_id, user_id))
    audit(user_id, "alias_variant_deleted", alias_id)


def redact_packet(value: str) -> str:
    value = re.sub(r"\b\d{4}\s?\d{4}\s?\d{4}\b", "[AADHAAR REDACTED]", value)
    value = re.sub(r"\b[6-9]\d{9}\b", "[MOBILE REDACTED]", value)
    value = re.sub(r"\b[A-Z]{5}\d{4}[A-Z]\b", "[PAN REDACTED]", value, flags=re.IGNORECASE)
    value = re.sub(r"[\w.+-]+@[\w-]+\.[\w.-]+", "[EMAIL REDACTED]", value)
    return value


def handoff_packet(payload: dict, user_id: str | None = None, save: bool = False) -> dict:
    application = text_value(payload.get("application"), 160) or "Application"
    step = text_value(payload.get("step"), 500) or "Not recorded"
    error_text = text_value(payload.get("error_text"), 1000) or "No error text supplied"
    stage = text_value(payload.get("stage"), 120) or "Unknown stage"
    reference = text_value(payload.get("reference"), 120)
    completed = payload.get("completed") or []
    attempts = payload.get("attempts") or []
    documents = payload.get("documents") or []
    redacted = bool(payload.get("redacted", True))
    completed_text = "\n".join(f"- {text_value(item, 240)}" for item in completed if str(item).strip()) or "- None recorded"
    attempts_text = "\n".join(f"- {text_value(item, 240)}" for item in attempts if str(item).strip()) or "- None recorded"
    documents_text = "\n".join(f"- {text_value(item, 240)}" for item in documents if str(item).strip()) or "- None recorded"
    lines = [
        "STUCK-STEP HANDOFF PACKET",
        f"Application: {application}",
        f"Stage: {stage}",
        f"Reference: {reference or 'Not available'}",
        "",
        "Exact step where work stopped:",
        step,
        "",
        "Verbatim error text:",
        f'"{error_text}"',
        "",
        "Completed steps:",
        completed_text,
        "",
        "Attempts already made:",
        attempts_text,
        "",
        "Documents already attached or ready:",
        documents_text,
        "",
        "Request to the helper:",
        "Please identify the exact missing document or field, state where to submit it, and confirm whether prior attempts are still valid.",
        "",
        "Safety note:",
        "This packet is a local draft. It is not auto-sent and is not an official record. Verify at the official portal.",
    ]
    packet = "\n".join(lines)
    if redacted:
        packet = redact_packet(packet)
    record_id = ""
    if user_id and save:
        with db.connect() as connection:
            record_id = str(uuid.uuid4())
            connection.execute(
                """
                INSERT INTO handoff_packets (id, user_id, application, content, redacted, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (record_id, user_id, application, packet, int(redacted), now()),
            )
        audit(user_id, "handoff_packet_saved", record_id)
    return {"application": application, "redacted": redacted, "packet": packet, "id": record_id, "auto_sent": False}


def get_handoff_packets(user_id: str) -> list[dict]:
    with db.connect() as connection:
        rows = connection.execute(
            "SELECT id, application, content, redacted, created_at FROM handoff_packets WHERE user_id = ? ORDER BY created_at DESC LIMIT 20",
            (user_id,),
        ).fetchall()
    return rows_to_dicts(rows)


def decode_error(payload: dict) -> dict:
    error_text = text_value(payload.get("error_text"), 1500)
    language = normalize_language(text_value(payload.get("language"), 20))
    code = {"English": "en", "Telugu": "te", "Hindi": "hi"}[language]
    lowered = error_text.lower()
    matches = []
    for rule in ERROR_RULES:
        if any(pattern in lowered for pattern in rule["patterns"]):
            matches.append(
                {
                    "cause": rule["cause"].get(code, rule["cause"]["en"]),
                    "next_action": rule["action"].get(code, rule["action"]["en"]),
                    "confidence": rule["confidence"],
                    "auto_retry_allowed": False,
                }
            )
    if not matches:
        matches.append(
            {
                "cause": "This error is not in the local rule table, so FormEase will not guess a cause.",
                "next_action": "Copy the exact error text, check the official help page, and use a handoff packet if the portal does not explain the next step.",
                "confidence": "low",
                "auto_retry_allowed": False,
            }
        )
    return {
        "language": language,
        "error_text": error_text,
        "matches": matches,
        "disclaimer": "Advisory decoder only. Never auto-retry a submission or payment.",
    }


def receipt_snapshot(row) -> dict:
    return {
        "id": row["id"],
        "application": row["application"],
        "reference": row["reference"],
        "sent_at": row["sent_at"],
        "confirmation_text": row["confirmation_text"],
        "status": row["status"],
        "notes": row["notes"],
        "created_at": row["created_at"],
    }


def save_receipt(user_id: str, payload: dict) -> dict:
    application = text_value(payload.get("application"), 160)
    if not application:
        raise ValueError("Application is required")
    sent_at = text_value(payload.get("sent_at"), 20)
    try:
        date.fromisoformat(sent_at[:10])
    except ValueError as exc:
        raise ValueError("Sent date must be YYYY-MM-DD") from exc
    status = text_value(payload.get("status"), 40) or "unconfirmed"
    if status not in RECEIPT_STATUSES:
        raise ValueError("Unsupported receipt status")
    confirmation_text = text_value(payload.get("confirmation_text"), 1000)
    if status == "confirmed" and not confirmation_text:
        raise ValueError("Attach acknowledgement text before confirming a submission")
    if status == "unconfirmed":
        status = "needs_acknowledgement"
    record_id = str(uuid.uuid4())
    with db.connect() as connection:
        connection.execute(
            """
            INSERT INTO receipts (id, user_id, application, reference, sent_at, confirmation_text, status, notes, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record_id,
                user_id,
                application,
                text_value(payload.get("reference"), 120),
                sent_at[:10],
                confirmation_text,
                status,
                text_value(payload.get("notes"), 1000),
                now(),
            ),
        )
        row = connection.execute("SELECT * FROM receipts WHERE id = ?", (record_id,)).fetchone()
    audit(user_id, "receipt_saved", record_id)
    return receipt_snapshot(row)


def get_receipts(user_id: str) -> list[dict]:
    with db.connect() as connection:
        rows = connection.execute(
            "SELECT * FROM receipts WHERE user_id = ? ORDER BY sent_at DESC",
            (user_id,),
        ).fetchall()
    return [receipt_snapshot(row) for row in rows]


def confirm_receipt(user_id: str, receipt_id: str, payload: dict) -> dict:
    confirmation_text = text_value(payload.get("confirmation_text"), 1000)
    if not confirmation_text:
        raise ValueError("Acknowledgement text is required")
    with db.connect() as connection:
        connection.execute(
            "UPDATE receipts SET status = 'confirmed', confirmation_text = ? WHERE id = ? AND user_id = ?",
            (confirmation_text, receipt_id, user_id),
        )
        row = connection.execute("SELECT * FROM receipts WHERE id = ? AND user_id = ?", (receipt_id, user_id)).fetchone()
    if not row:
        raise ValueError("Receipt not found")
    audit(user_id, "receipt_confirmed", receipt_id)
    return receipt_snapshot(row)


def delete_receipt(user_id: str, receipt_id: str) -> None:
    with db.connect() as connection:
        connection.execute("DELETE FROM receipts WHERE id = ? AND user_id = ?", (receipt_id, user_id))
    audit(user_id, "receipt_deleted", receipt_id)


def field_cards(payload: dict) -> dict:
    form_key = text_value(payload.get("form_key"), 80)
    template = forms.get_template(form_key)
    if not template:
        raise ValueError("Choose a supported form type")
    language = normalize_language(text_value(payload.get("language"), 20))
    code = forms.language_code(language)
    facts = payload.get("facts") or {}
    if not isinstance(facts, dict):
        facts = {}
    cards = []
    for field in template["fields"]:
        field_id = field["id"]
        guide = FIELD_GUIDE.get(field_id, {"where": "Read the official checklist and copy the value from your proof.", "variants": ["Exact printed value"]})
        cards.append(
            {
                "field": field_id,
                "label": field["labels"].get(code, field["labels"]["en"]),
                "hint": field["hints"].get(code, field["hints"]["en"]),
                "where_to_get": guide["where"],
                "accepted_variants": guide["variants"],
                "have_it": bool(facts.get(field_id)),
                "last_reviewed": date.today().isoformat(),
                "source_url": template["source_url"],
            }
        )
    return {"language": language, "form_key": form_key, "cards": cards, "note": "Field cards are a local checklist, not official guidance."}


def lint_citations(payload: dict) -> dict:
    text = text_value(payload.get("text"), 12000)
    sources = payload.get("sources") or []
    if not isinstance(sources, list):
        sources = []
    citation_map = []
    for index, source in enumerate(sources, start=1):
        if not isinstance(source, dict):
            continue
        last_checked = text_value(source.get("last_checked"), 40)
        stale = False
        try:
            checked = date.fromisoformat(last_checked[:10])
            stale = (date.today() - checked).days > 365
        except ValueError:
            stale = bool(last_checked)
        citation_map.append(
            {
                "id": index,
                "marker": f"[ID:{index}]",
                "title": text_value(source.get("title"), 160) or "Source",
                "url": text_value(source.get("url"), 500),
                "last_checked": last_checked,
                "stale": stale,
            }
        )
    markers = [int(value) for value in re.findall(r"\[(?:ID|ref)\s*[:=]\s*(\d+)\]", text, flags=re.IGNORECASE)]
    valid_ids = {item["id"] for item in citation_map}
    unresolved = sorted(set(value for value in markers if value not in valid_ids))
    return {
        "citation_map": citation_map,
        "markers": markers,
        "resolved": [value for value in markers if value in valid_ids],
        "unresolved": unresolved,
        "claims_without_citation": bool(text) and not markers,
        "stale_sources": [item["marker"] for item in citation_map if item["stale"]],
        "note": "Citation IDs are regenerated for this turn only. Unresolved IDs are rejected.",
    }


def preflight_card(payload: dict) -> dict:
    form_key = text_value(payload.get("form_key"), 80)
    template = forms.get_template(form_key)
    if not template:
        raise ValueError("Choose a supported form type")
    language = normalize_language(text_value(payload.get("language"), 20))
    code = forms.language_code(language)
    minutes = 8 + 4 * len(template["fields"])
    documents = []
    for field in template["fields"]:
        guide = FIELD_GUIDE.get(field["id"], {"where": "Use the official checklist for this field."})
        documents.append(
            {
                "field": field["id"],
                "label": field["labels"].get(code, field["labels"]["en"]),
                "where": guide["where"],
            }
        )
    return {
        "language": language,
        "title": template["title"].get(code, template["title"]["en"]),
        "estimated_minutes": minutes,
        "documents": documents,
        "language_rule": f"Interface follows {language}. Official answer language must be checked on the portal.",
        "save_rules": [
            "FormEase autosaves a local draft without an account or paywall.",
            "Saved drafts are independent records, not official submissions.",
        ],
        "attempt_rules": ["Record each attempt before retrying a payment, upload or submission."],
        "checklist": [item["label"] for item in documents],
        "source_url": template["source_url"],
        "partial_template_notice": "This checklist is built from a local partial template. Verify the full current list on the official source.",
    }


def privacy_snapshot(user_id: str | None) -> dict:
    categories = []
    if user_id:
        with db.connect() as connection:
            for table in (
                "recovery_drafts",
                "ocr_reviews",
                "alias_variants",
                "handoff_packets",
                "receipts",
                "consent_ledger",
                "document_ledger",
                "facts",
                "cases",
                "statuses",
                "deadlines",
                "grievances",
            ):
                count = connection.execute(f"SELECT COUNT(*) AS total FROM {table} WHERE user_id = ?", (user_id,)).fetchone()["total"]
                categories.append({"table": table, "records": count})
    return {
        "local_only": True,
        "database_path": str(db.DB_PATH),
        "external_services": [],
        "network_calls": [
            {"destination": "127.0.0.1:11434", "purpose": "local Ollama generation", "external": False},
            {"destination": "browser speech engine", "purpose": "on-device or browser-provided speech", "external": False},
        ],
        "stored_categories": categories,
        "ai_visibility": "OCR and document text stay local. Only the text you ask about is passed to the local Ollama model.",
        "deletion_scope": "Recovery Lab records can be deleted without removing account credentials.",
        "export_endpoint": "/api/recovery/export",
    }


def delete_recovery_data(user_id: str) -> dict:
    tables = (
        "recovery_drafts",
        "ocr_reviews",
        "alias_variants",
        "handoff_packets",
        "receipts",
        "consent_ledger",
        "document_ledger",
    )
    deleted = {}
    with db.connect() as connection:
        for table in tables:
            cursor = connection.execute(f"DELETE FROM {table} WHERE user_id = ?", (user_id,))
            deleted[table] = cursor.rowcount
    audit(user_id, "recovery_data_deleted", dumps(deleted))
    return {"deleted": deleted, "notice": "Account credentials were not deleted."}


def save_consent(user_id: str, payload: dict) -> dict:
    purpose = text_value(payload.get("purpose"), 120)
    if not purpose:
        raise ValueError("Consent purpose is required")
    record_id = str(uuid.uuid4())
    with db.connect() as connection:
        connection.execute(
            """
            INSERT INTO consent_ledger (id, user_id, purpose, version, notice_text, accepted, withdrawal_notes, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record_id,
                user_id,
                purpose,
                text_value(payload.get("version"), 40) or "2026-11-28",
                text_value(payload.get("notice_text"), 1000),
                int(bool(payload.get("accepted", True))),
                text_value(payload.get("withdrawal_notes"), 500),
                now(),
            ),
        )
        row = connection.execute("SELECT * FROM consent_ledger WHERE id = ?", (record_id,)).fetchone()
    audit(user_id, "consent_recorded", purpose)
    return dict(row)


def get_consents(user_id: str) -> list[dict]:
    with db.connect() as connection:
        rows = connection.execute(
            "SELECT * FROM consent_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 30",
            (user_id,),
        ).fetchall()
    return rows_to_dicts(rows)


def delete_consent(user_id: str, consent_id: str) -> None:
    with db.connect() as connection:
        connection.execute("DELETE FROM consent_ledger WHERE id = ? AND user_id = ?", (consent_id, user_id))
    audit(user_id, "consent_record_deleted", consent_id)


def document_snapshot(row) -> dict:
    expiry = text_value(row["expiry_date"], 20)
    expired = False
    if expiry:
        try:
            expired = date.fromisoformat(expiry[:10]) < date.today()
        except ValueError:
            expired = False
    return {
        "id": row["id"],
        "label": row["label"],
        "issuer": row["issuer"],
        "issue_date": row["issue_date"],
        "expiry_date": expiry,
        "document_hash": row["document_hash"],
        "last_used_form": row["last_used_form"],
        "notes": row["notes"],
        "expired": expired,
        "created_at": row["created_at"],
    }


def save_document(user_id: str, payload: dict) -> dict:
    label = text_value(payload.get("label"), 120)
    summary = text_value(payload.get("summary_text"), 5000)
    document_hash = text_value(payload.get("document_hash"), 120) or hash_text(summary or label)
    if not label or not summary:
        raise ValueError("Document label and summary text are required")
    record_id = str(uuid.uuid4())
    with db.connect() as connection:
        connection.execute(
            """
            INSERT INTO document_ledger
                (id, user_id, label, issuer, issue_date, expiry_date, document_hash, last_used_form, notes, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record_id,
                user_id,
                label,
                text_value(payload.get("issuer"), 120),
                text_value(payload.get("issue_date"), 20),
                text_value(payload.get("expiry_date"), 20),
                document_hash,
                text_value(payload.get("last_used_form"), 80),
                text_value(payload.get("notes"), 1000),
                now(),
            ),
        )
        row = connection.execute("SELECT * FROM document_ledger WHERE id = ?", (record_id,)).fetchone()
    audit(user_id, "document_ledger_saved", record_id)
    return document_snapshot(row)


def get_documents(user_id: str) -> list[dict]:
    with db.connect() as connection:
        rows = connection.execute(
            "SELECT * FROM document_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 30",
            (user_id,),
        ).fetchall()
    return [document_snapshot(row) for row in rows]


def delete_document(user_id: str, document_id: str) -> None:
    with db.connect() as connection:
        connection.execute("DELETE FROM document_ledger WHERE id = ? AND user_id = ?", (document_id, user_id))
    audit(user_id, "document_ledger_deleted", document_id)


def language_overlay(payload: dict) -> dict:
    form_key = text_value(payload.get("form_key"), 80)
    template = forms.get_template(form_key)
    if not template:
        raise ValueError("Choose a supported form type")
    language = normalize_language(text_value(payload.get("language"), 20))
    code = forms.language_code(language)
    labels = [
        {
            "field": field["id"],
            "interface_label": field["labels"].get(code, field["labels"]["en"]),
            "answer_language": "Official form language",
            "hint": field["hints"].get(code, field["hints"]["en"]),
        }
        for field in template["fields"]
    ]
    return {
        "language": language,
        "form_key": form_key,
        "labels": labels,
        "legal_terms_not_translated": ["legal name", "jurisdiction", "sworn declaration", "notarisation"],
        "note": "Interface labels follow the selected language. Answers stay in the official form language so legal meaning is not machine-translated.",
    }


def accessibility_export(payload: dict) -> dict:
    form_key = text_value(payload.get("form_key"), 80)
    language = normalize_language(text_value(payload.get("language"), 20))
    title = text_value(payload.get("title"), 160) or "Accessible answer sheet"
    values = payload.get("values") or {}
    if not isinstance(values, dict):
        values = {}
    rows = "\n".join(
        f"<tr><th scope=\"row\">{key}</th><td>{value}</td></tr>"
        for key, value in values.items()
    ) or "<tr><th scope=\"row\">Status</th><td>No values supplied</td></tr>"
    html = (
        "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">"
        f"<title>{title}</title></head><body>"
        f"<main><h1>{title}</h1><p>Language: {language}</p>"
        f"<table><caption>Answers for {form_key}</caption><tbody>{rows}</tbody></table>"
        "<p role=\"note\">This is a local answer sheet, not an official form.</p>"
        "</main></body></html>"
    )
    text_sheet = "\n".join([title, f"Language: {language}", f"Form: {form_key}", "", *(f"{key}: {value}" for key, value in values.items()), "", "Local draft. Not an official form."])
    checks = [
        {"name": "lang attribute", "passed": 'lang="' in html, "detail": "Document declares a language."},
        {"name": "table caption", "passed": "<caption>" in html, "detail": "Answer table has a caption."},
        {"name": "row headers", 'passed': '<th scope="row">' in html, "detail": "Each answer row has a scoped header."},
        {"name": "status note", "passed": 'role="note"' in html, "detail": "Draft status is exposed as a note."},
    ]
    return {
        "language": language,
        "form_key": form_key,
        "html": html,
        "text": text_sheet,
        "checks": checks,
        "manual_checks": ["Screen reader pass with NVDA or VoiceOver", "Keyboard-only navigation", "220% zoom reflow"],
        "note": "Automated static checks pass is necessary but not sufficient for accessibility.",
    }


def stopwords() -> set[str]:
    return {"the", "a", "an", "of", "for", "to", "in", "on", "and", "or", "is", "are", "what", "when", "where", "how", "do", "i", "my"}


def ask_document(payload: dict) -> dict:
    document_text = text_value(payload.get("document_text"), 20000)
    question = text_value(payload.get("question"), 1000)
    filename = text_value(payload.get("filename"), 160) or "uploaded_notice.txt"
    if not document_text or not question:
        raise ValueError("Document text and question are required")
    paragraphs = [part.strip() for part in re.split(r"\n\s*\n|\n", document_text) if part.strip()]
    chunks = []
    for index, paragraph in enumerate(paragraphs[:120], start=1):
        chunks.append(
            {
                "filename": filename,
                "page": max(1, (index - 1) // 12 + 1),
                "chunk_id": f"C{index:03d}",
                "text": paragraph[:1200],
            }
        )
    terms = [term for term in re.findall(r"[\w\u0c00-\u0c7f\u0900-\u097f]+", question.lower()) if term not in stopwords()]
    scored = []
    for chunk in chunks:
        lowered = chunk["text"].lower()
        score = sum(1 for term in terms if term in lowered)
        if score:
            scored.append((score, chunk))
    scored.sort(key=lambda item: item[0], reverse=True)
    top = scored[:3] or [(1, chunk) for chunk in chunks[:3]]
    citations = [
        {**chunk, "score": score, "excerpt": chunk["text"][:500]}
        for score, chunk in top
    ]
    answer_lines = [chunk["text"][:700] for _, chunk in top]
    answer = "Local extractive answer from your document:\n\n" + "\n\n".join(answer_lines)
    return {
        "filename": filename,
        "question": question,
        "answer": answer,
        "citations": citations,
        "confidence": "high" if scored else "low",
        "disclaimer": "Extractive local answer with citations. This is not legal or official advice.",
    }


def detect_scripts(text: str) -> list[str]:
    scripts = []
    if re.search(r"[\u0c00-\u0c7f]", text):
        scripts.append("Telugu")
    if re.search(r"[\u0900-\u097f]", text):
        scripts.append("Devanagari")
    if re.search(r"[A-Za-z]", text):
        scripts.append("Latin")
    return scripts or ["Unknown"]


def ocr_router(payload: dict, boxes: list[dict] | None = None) -> dict:
    text = text_value(payload.get("text"), 20000)
    boxes = boxes or payload.get("boxes") or []
    language = normalize_language(text_value(payload.get("language"), 20))
    if not text and boxes:
        text = "\n".join(text_value(item.get("text"), 300) for item in boxes if isinstance(item, dict))
    if not text:
        raise ValueError("Text or OCR boxes are required")
    scripts = detect_scripts(text)
    if "Telugu" in scripts or "Devanagari" in scripts:
        engine = "rapidocr"
        reason = "Indic script detected; route to the local multilingual OCR engine."
    elif shutil.which("tesseract"):
        engine = "tesseract"
        reason = "Clean Latin script detected; local Tesseract binary is available."
    else:
        engine = "rapidocr"
        reason = "Latin script detected; Tesseract is not installed, so use the local multilingual OCR engine."
    normalized = re.sub(r"[ \t]+", " ", text)
    normalized = re.sub(r"\s*\n\s*", "\n", normalized)
    normalized = re.sub(r"\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b", r"\1/\2/\3", normalized)
    mean_confidence = 0
    if boxes and isinstance(boxes, list):
        values = [float(item.get("confidence") or 0) for item in boxes if isinstance(item, dict)]
        mean_confidence = round(sum(values) / len(values), 2) if values else 0
    return {
        "language": language,
        "detected_scripts": scripts,
        "engine": engine,
        "reason": reason,
        "normalized_text": normalized[:20000],
        "items": boxes[:200],
        "mean_confidence": mean_confidence,
        "postprocessing": ["spaces normalized", "line breaks normalized", "date separator checked"],
        "disclaimer": "Router recommendation and normalization are local. Review low-confidence text manually.",
    }


def model_health() -> dict:
    model_paths = {
        "telugu_stt": Path("datasets/models/shruti_telugu/shruti-telugu.cact"),
        "hindi_stt": Path("datasets/models/shruti_hindi/shruti.cact"),
    }
    models = []
    for name, path in model_paths.items():
        exists = path.exists()
        size = path.stat().st_size if exists else 0
        checksum_prefix = ""
        if exists:
            with path.open("rb") as handle:
                checksum_prefix = hashlib.sha256(handle.read(1024 * 1024)).hexdigest()[:12]
        models.append(
            {
                "name": name,
                "path": str(path),
                "available": exists and size > 0,
                "size_bytes": size,
                "checksum_prefix": checksum_prefix,
            }
        )
    try:
        import rapidocr_onnxruntime

        rapidocr_available = True
    except Exception:
        rapidocr_available = False
        rapidocr_onnxruntime = None
    ollama_path = shutil.which("ollama") or os.getenv("OLLAMA_PATH") or r"C:\Users\srest\AppData\Local\Programs\Ollama\ollama.exe"
    rag_records = len(rag.load_corpus())
    ready = all(item["available"] for item in models) and rapidocr_available and rag_records > 0
    return {
        "status": "ready" if ready else "needs_attention",
        "models": models,
        "rapidocr_available": rapidocr_available,
        "rapidocr_version": getattr(rapidocr_onnxruntime, "__version__", "unknown"),
        "ollama_path": ollama_path,
        "ollama_path_exists": Path(ollama_path).exists() if ollama_path else False,
        "rag_records": rag_records,
        "browser_speech": "reported by frontend",
        "checked_at": now(),
    }


def export_recovery_data(user_id: str) -> dict:
    with db.connect() as connection:
        tables = {
            "drafts": "recovery_drafts",
            "ocr_reviews": "ocr_reviews",
            "aliases": "alias_variants",
            "handoff_packets": "handoff_packets",
            "receipts": "receipts",
            "consents": "consent_ledger",
            "documents": "document_ledger",
        }
        result = {}
        for key, table in tables.items():
            result[key] = rows_to_dicts(
                connection.execute(f"SELECT * FROM {table} WHERE user_id = ? ORDER BY created_at DESC", (user_id,)).fetchall()
            )
    result["exported_at"] = now()
    result["notice"] = "Local export only. It is not an official certificate or acknowledgement."
    return result
