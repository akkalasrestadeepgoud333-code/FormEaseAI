import hashlib
import io
import json
import re
from difflib import SequenceMatcher
from datetime import date, datetime, timezone
from pathlib import Path
from xml.sax.saxutils import escape

import numpy as np
from fastapi import HTTPException
from PIL import Image
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from backend import db, emotion, llm

_OCR = None
_FONT_NAMES = {}

TEMPLATES = [
    {
        "key": "learner-licence",
        "title": {
            "en": "Learner Driving Licence",
            "te": "లెర్నర్ డ్రైవింగ్ లైసెన్స్",
            "hi": "लर्नर ड्राइविंग लाइसेंस",
        },
        "source_url": "https://parivahan.gov.in/en/faq/learners-license-related-services?page=4",
        "keywords": ["learner", "driving licence", "driving license", "form 5", "sarathi", "డ్రైవింగ్", "ड्राइविंग"],
        "fields": [
            {
                "id": "full_name",
                "labels": {"en": "Full name", "te": "పూర్తి పేరు", "hi": "पूरा नाम"},
                "hints": {"en": "As printed on your identity proof", "te": "గుర్తింపు పత్రంలో ఉన్న విధంగా", "hi": "पहचान दस्तावेज़ में जैसे लिखा है"},
                "type": "text",
                "aliases": ["name", "full name", "పేరు", "नाम"],
            },
            {
                "id": "date_of_birth",
                "labels": {"en": "Date of birth", "te": "జన్మతేదీ", "hi": "जन्म तिथि"},
                "hints": {"en": "DD/MM/YYYY", "te": "DD/MM/YYYY", "hi": "DD/MM/YYYY"},
                "type": "date",
                "aliases": ["date of birth", "dob", "జన్మతేదీ", "जन्म तिथि"],
            },
            {
                "id": "address",
                "labels": {"en": "Address", "te": "చిరునామా", "hi": "पता"},
                "hints": {"en": "Current residential address", "te": "ప్రస్తుత నివాస చిరునామా", "hi": "वर्तमान निवास पता"},
                "type": "text",
                "aliases": ["address", "చిరునామా", "पता"],
            },
            {
                "id": "mobile",
                "labels": {"en": "Mobile number", "te": "మొబైల్ నంబర్", "hi": "मोबाइल नंबर"},
                "hints": {"en": "10-digit Indian mobile number", "te": "10 అంకెల మొబైల్ నంబర్", "hi": "10 अंकों का मोबाइल नंबर"},
                "type": "tel",
                "aliases": ["mobile", "phone", "మొబైల్", "मोबाइल"],
            },
            {
                "id": "vehicle_class",
                "labels": {"en": "Vehicle class", "te": "వాహన తరగతి", "hi": "वाहन श्रेणी"},
                "hints": {"en": "For example, two-wheeler or light motor vehicle", "te": "ఉదాహరణకు, టూ-వీలర్ లేదా LMV", "hi": "जैसे, दोपहिया या LMV"},
                "type": "text",
                "aliases": ["vehicle class", "class of vehicle", "వాహన తరగతి", "वाहन श्रेणी"],
            },
        ],
    },
    {
        "key": "passport",
        "title": {
            "en": "Passport Application",
            "te": "పాస్\u200cపోర్ట్ దరఖాస్తు",
            "hi": "पासपोर्ट आवेदन",
        },
        "source_url": "https://www.passportindia.gov.in/psp/GettingStarted",
        "keywords": ["passport", "passport seva", "పాస్\u200cపోర్ట్", "पासपोर्ट"],
        "fields": [
            {
                "id": "full_name",
                "labels": {"en": "Full name", "te": "పూర్తి పేరు", "hi": "पूरा नाम"},
                "hints": {"en": "As printed in your passport application", "te": "దరఖాస్తులో ఉన్న విధంగా", "hi": "आवेदन में जैसे लिखा है"},
                "type": "text",
                "aliases": ["name", "full name", "పేరు", "नाम"],
            },
            {
                "id": "date_of_birth",
                "labels": {"en": "Date of birth", "te": "జన్మతేదీ", "hi": "जन्म तिथि"},
                "hints": {"en": "DD/MM/YYYY", "te": "DD/MM/YYYY", "hi": "DD/MM/YYYY"},
                "type": "date",
                "aliases": ["date of birth", "dob", "జన్మతేదీ", "जन्म तिथि"],
            },
            {
                "id": "address",
                "labels": {"en": "Address", "te": "చిరునామా", "hi": "पता"},
                "hints": {"en": "Current residential address", "te": "ప్రస్తుత నివాస చిరునామా", "hi": "वर्तमान निवास पता"},
                "type": "text",
                "aliases": ["address", "చిరునామా", "पता"],
            },
            {
                "id": "application_type",
                "labels": {"en": "Application type", "te": "దరఖాస్తు రకం", "hi": "आवेदन प्रकार"},
                "hints": {"en": "Fresh passport or reissue", "te": "కొత్త పాస్\u200cపోర్ట్ లేదా పునఃజారీ", "hi": "नया पासपोर्ट या पुनः जारी"},
                "type": "select",
                "options": ["Fresh passport", "Reissue"],
                "aliases": ["application type", "fresh", "reissue", "దరఖాస్తు రకం", "आवेदन प्रकार"],
            },
            {
                "id": "mobile",
                "labels": {"en": "Mobile number", "te": "మొబైల్ నంబర్", "hi": "मोबाइल नंबर"},
                "hints": {"en": "10-digit Indian mobile number", "te": "10 అంకెల మొబైల్ నంబర్", "hi": "10 अंकों का मोबाइल नंबर"},
                "type": "tel",
                "aliases": ["mobile", "phone", "మొబైల్", "मोबाइल"],
            },
        ],
    },
    {
        "key": "aadhaar-update",
        "title": {
            "en": "Aadhaar Update",
            "te": "ఆధార్ నవీకరణ",
            "hi": "आधार अपडेट",
        },
        "source_url": "https://uidai.gov.in/en/updating-data-on-aadhaar",
        "keywords": ["aadhaar", "uidai", "ఆధార్", "आधार"],
        "fields": [
            {
                "id": "full_name",
                "labels": {"en": "Full name", "te": "పూర్తి పేరు", "hi": "पूरा नाम"},
                "hints": {"en": "Name as per current Aadhaar record", "te": "ప్రస్తుత ఆధార్ రికార్డులోని పేరు", "hi": "वर्तमान आधार रिकॉर्ड में नाम"},
                "type": "text",
                "aliases": ["name", "full name", "పేరు", "नाम"],
            },
            {
                "id": "aadhaar_number",
                "labels": {"en": "Aadhaar number", "te": "ఆధార్ సంఖ్య", "hi": "आधार संख्या"},
                "hints": {"en": "12-digit Aadhaar number", "te": "12 అంకెల ఆధార్ సంఖ్య", "hi": "12 अंकों का आधार नंबर"},
                "type": "text",
                "aliases": ["aadhaar number", "uid", "ఆధార్ సంఖ్య", "आधार संख्या"],
            },
            {
                "id": "address",
                "labels": {"en": "Updated address", "te": "కొత్త చిరునామా", "hi": "अपडेट किया गया पता"},
                "hints": {"en": "New residential address", "te": "కొత్త నివాస చిరునామా", "hi": "नया निवास पता"},
                "type": "text",
                "aliases": ["address", "చిరునామా", "पता"],
            },
            {
                "id": "mobile",
                "labels": {"en": "Mobile number", "te": "మొబైల్ నంబర్", "hi": "मोबाइल नंबर"},
                "hints": {"en": "Mobile number for OTP", "te": "OTP కోసం మొబైల్ నంబర్", "hi": "OTP के लिए मोबाइल नंबर"},
                "type": "tel",
                "aliases": ["mobile", "phone", "మొబైల్", "मोबाइल"],
            },
        ],
    },
    {
        "key": "gst-registration",
        "title": {
            "en": "GST Registration",
            "te": "GST నమోదు",
            "hi": "GST पंजीकरण",
        },
        "source_url": "https://tutorial.gst.gov.in/userguide/registration/Apply_for_Registration_Normal_Taxpayer.htm",
        "keywords": ["gst", "gstin", "registration", "taxpayer", "జీఎస్టీ", "जीएसटी"],
        "fields": [
            {
                "id": "legal_name",
                "labels": {"en": "Legal name", "te": "చట్టపరమైన పేరు", "hi": "कानूनी नाम"},
                "hints": {"en": "Name on PAN or business registration", "te": "PAN లేదా వ్యాపార నమోదులో పేరు", "hi": "PAN या व्यापार पंजीकरण में नाम"},
                "type": "text",
                "aliases": ["legal name", "business name", "name", "చట్టపరమైన పేరు", "कानूनी नाम"],
            },
            {
                "id": "pan",
                "labels": {"en": "PAN", "te": "PAN", "hi": "PAN"},
                "hints": {"en": "10-character PAN", "te": "10 అక్షరాల PAN", "hi": "10 अक्षरों का PAN"},
                "type": "text",
                "aliases": ["pan", "permanent account number"],
            },
            {
                "id": "address",
                "labels": {"en": "Principal address", "te": "ప్రధాన చిరునామా", "hi": "मुख्य पता"},
                "hints": {"en": "Principal place of business", "te": "వ్యాపార ప్రధాన స్థానం", "hi": "व्यापार का मुख्य स्थान"},
                "type": "text",
                "aliases": ["address", "చిరునామా", "पता"],
            },
            {
                "id": "mobile",
                "labels": {"en": "Mobile number", "te": "మొబైల్ నంబర్", "hi": "मोबाइल नंबर"},
                "hints": {"en": "Authorised signatory mobile number", "te": "అధీకృత సంతకర్త మొబైల్ నంబర్", "hi": "अधिकृत हस्ताक्षरकर्ता का मोबाइल नंबर"},
                "type": "tel",
                "aliases": ["mobile", "phone", "మొబైల్", "मोबाइल"],
            },
        ],
    },
]


def language_code(language: str) -> str:
    value = (language or "English").lower()
    if value.startswith("te"):
        return "te"
    if value.startswith("hi"):
        return "hi"
    return "en"


def get_ocr():
    global _OCR
    if _OCR is None:
        from rapidocr_onnxruntime import RapidOCR

        _OCR = RapidOCR()
    return _OCR


def public_template(template: dict) -> dict:
    result = {
        "key": template["key"],
        "title": template["title"],
        "source_url": template["source_url"],
        "fields": [
            {key: value for key, value in field.items() if key != "aliases"}
            for field in template["fields"]
        ],
    }
    if template.get("is_generic"):
        result["is_generic"] = True
    return result


def list_templates() -> list[dict]:
    return [public_template(template) for template in TEMPLATES]


def save_generated_template(template: dict, ocr_text: str) -> None:
    with db.connect() as connection:
        connection.execute(
            """
            INSERT OR REPLACE INTO generated_templates (key, template_json, ocr_text, created_at)
            VALUES (?, ?, ?, ?)
            """,
            (
                template["key"],
                json.dumps(template, ensure_ascii=False),
                ocr_text,
                datetime.now(timezone.utc).isoformat(),
            ),
        )


def load_generated_template(key: str) -> dict | None:
    with db.connect() as connection:
        row = connection.execute(
            "SELECT template_json FROM generated_templates WHERE key = ?", (key,)
        ).fetchone()
    if not row:
        return None
    try:
        template = json.loads(row["template_json"])
    except (TypeError, ValueError):
        return None
    if not isinstance(template, dict) or not template.get("fields"):
        return None
    return template


def get_template(key: str | None) -> dict | None:
    if not key:
        return None
    template = next((item for item in TEMPLATES if item["key"] == key), None)
    if template:
        return template
    if key.startswith("uploaded-"):
        return load_generated_template(key)
    return None


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", value.lower()).strip("_")
    return slug[:48] or "field"


def _canonical_field(label: str) -> dict | None:
    lowered = re.sub(r"\s+", " ", label).strip().lower()
    qualifiers = ("father", "mother", "spouse", "guardian", "parent", "husband", "wife")
    for template in TEMPLATES:
        for field in template["fields"]:
            aliases = [field["labels"]["en"], *field.get("aliases", [])]
            for alias in aliases:
                normalized = re.sub(r"\s+", " ", alias).strip().lower()
                if len(normalized) < 3:
                    continue
                if normalized == lowered:
                    return field
                if normalized in {"name", "full name"} and any(item in lowered for item in qualifiers):
                    continue
                if normalized == "address" and "email" in lowered:
                    continue
                if len(normalized) >= 5 and re.search(rf"\b{re.escape(normalized)}\b", lowered):
                    return field
    return None


FIELD_TYPES = {"text", "date", "tel", "select", "mcq", "checkbox", "true_false", "feedback", "rating"}
CHOICE_TYPES = {"select", "mcq", "checkbox", "true_false", "rating"}


def _infer_field_type(label: str, options: list[str] | None = None) -> str:
    lowered = label.lower()
    if any(
        marker in lowered
        for marker in (
            "select all",
            "choose all",
            "check all",
            "tick all",
            "all that apply",
            "multiple answers",
            "more than one",
            "多选",
            "అన్ని వర్తించే",
            "सभी लागू",
        )
    ):
        return "checkbox"
    if options and len(options) > 1:
        normalized_options = {str(option).strip().lower() for option in options}
        if normalized_options and normalized_options.issubset({"yes", "no", "true", "false"}):
            return "true_false"
        return "mcq"
    if any(
        term in lowered
        for term in ("feedback", "comment", "suggest", "describe", "explain", "reason", "grievance", "complaint", "remarks", "అభిప్రాయ", "రాయండి", "सुझाव", "शिकायत", "टिप्पणी", "वर्णन", "कारण")
    ):
        return "feedback"
    if any(term in lowered for term in ("rate ", "rating", "1 to 5", "1-5", "scale", "స్కోరు", "रेटिंग", "अंक")):
        return "rating"
    if any(term in lowered for term in ("date", "dob", "birth", "తేదీ", "जन्म", "तिथि")):
        return "date"
    if any(term in lowered for term in ("mobile", "phone", "contact", "మొబైల్", "मोबाइल")):
        return "tel"
    return "text"


def _normalize_field_type(value: str, label: str, options: list[str]) -> str:
    raw = str(value or "").strip().lower().replace("-", "_").replace(" ", "_")
    aliases = {
        "multiple_choice": "mcq",
        "multiplechoice": "mcq",
        "choice": "mcq",
        "radio": "mcq",
        "select": "mcq",
        "checkbox": "checkbox",
        "check_box": "checkbox",
        "multi_select": "checkbox",
        "multiselect": "checkbox",
        "multiple_response": "checkbox",
        "multi_response": "checkbox",
        "boolean": "true_false",
        "truefalse": "true_false",
        "yes_no": "true_false",
        "yesno": "true_false",
        "textarea": "feedback",
        "long_text": "feedback",
        "longtext": "feedback",
        "paragraph": "feedback",
        "comments": "feedback",
        "comment": "feedback",
        "star": "rating",
        "stars": "rating",
        "scale": "rating",
    }
    normalized = aliases.get(raw, raw)
    if normalized not in FIELD_TYPES:
        normalized = _infer_field_type(label, options)
    return normalized


OPTION_WORDS = {
    "yes", "no", "true", "false", "male", "female", "other", "none",
    "all of the above", "none of the above", "i agree", "i do not agree",
}


def _clean_option(line: str) -> str:
    value = line.strip(" \t-*•_")
    value = re.sub(r"^\s*(?:☑|☐|□|🔲|✅|\[\s*[xX✓ ]*\]?)\s*", "", value)
    value = re.sub(r"^\s*\(?[a-dA-D0-9ivx]{1,3}\)?\s*[.):-]\s+", "", value)
    return value.strip(" \t-*•_.:")


def _normalized_label(value: object) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]+", " ", _clean_option(str(value)).lower())).strip()


def _labels_match(left: object, right: object) -> bool:
    first = _normalized_label(left)
    second = _normalized_label(right)
    if not first or not second:
        return False
    if first == second or first in second or second in first:
        return True
    return SequenceMatcher(None, first, second).ratio() >= 0.78


def _is_instruction_only(label: str) -> bool:
    normalized = _normalized_label(label)
    if not normalized:
        return True
    if re.search(
        r"\b(select|choose|check|tick)\s+(all|one|any|the\s+appropriate)\b|\ball\s+that\s+apply\b|\bmore\s+than\s+one\b",
        normalized,
    ):
        return True
    return normalized in {
        "instructions",
        "instruction",
        "notes",
        "note",
        "declaration",
        "signature",
        "date",
        "page number",
        "official use only",
        "feedback",
        "feedback form",
        "form",
        "application",
        "application form",
        "questionnaire",
        "survey",
        "survey form",
        "rating",
        "ratings",
        "comments",
        "suggestions",
    }


def _is_option_line(line: str) -> bool:
    stripped = line.strip()
    lowered = stripped.lower()
    if re.match(r"^\s*(?:[-*•□◯○⬜☐☑✓🔲✅]|\[\s*[xX✓ ]*\]?|\(?[a-dA-D][).:]|\(?\d+[).:]|[ivx]+\.)\s*", stripped):
        return True
    if lowered in OPTION_WORDS:
        return True
    if len(stripped) <= 40 and re.match(r"^(yes|no|true|false|male|female|other|none|all of the above)\b", lowered):
        return True
    return False


def _has_checkbox_marker(line: str) -> bool:
    return bool(re.match(r"^\s*(?:☑|☐|□|🔲|✅|\[\s*[xX✓ ]*\]?)\s*", line.strip()))


def _is_checked_option_line(line: str) -> bool:
    return bool(re.match(r"^\s*(?:☑|✅|✓|\[\s*[xX✓]\s*\]?)\s*", line.strip()))


def _is_question_line(line: str) -> bool:
    stripped = line.strip()
    numbered = re.match(r"^\s*\d+[.)]\s+(.+)$", stripped)
    if numbered:
        remainder = numbered.group(1).strip()
        if remainder.lower() in OPTION_WORDS:
            return False
        return True
    if stripped.endswith(("?", "？")):
        return True
    lowered = stripped.lower()
    return bool(
        re.match(
            r"^(what|which|who|when|where|why|how|do|does|did|is|are|can|could|should|would|may|have|has|will|"
            r"(?:please\s+)?(?:describe|tell|write|share|explain|state|mention|list|rate|give|provide)|"
            r"దయచేసి|కృపయా|कृपया|ఏ|ఎప్పుడు|ఎలా|क्या|कैसे|कब|कहाँ|कौन)",
            lowered,
        )
    )


def _question_fields(text: str) -> list[dict]:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    fields: list[dict] = []
    index = 0
    while index < len(lines):
        if not _is_question_line(lines[index]):
            index += 1
            continue
        question = _clean_option(lines[index])
        options: list[str] = []
        saw_checkbox = False
        cursor = index + 1
        while cursor < len(lines) and len(options) < 8:
            candidate = lines[cursor]
            if _has_checkbox_marker(candidate):
                saw_checkbox = True
            if _is_question_line(candidate):
                break
            if ":" in candidate and not _is_option_line(candidate):
                break
            if _is_option_line(candidate) or (len(candidate) <= 40 and len(candidate.split()) <= 5):
                value = _clean_option(candidate)
                if value and value.lower() not in {item.lower() for item in options}:
                    options.append(value)
                cursor += 1
                continue
            break
        if question and len(question) <= 140:
            field_type = "checkbox" if saw_checkbox else _infer_field_type(question, options)
            if field_type == "true_false":
                options = ["True", "False"]
            elif field_type == "rating" and len(options) < 2:
                options = ["1", "2", "3", "4", "5"]
            fields.append(
                {
                    "label": question,
                    "type": field_type,
                    "options": options if field_type in CHOICE_TYPES else [],
                }
            )
        index = cursor if cursor > index + 1 else index + 1
    return fields


def _generic_labels(text: str) -> list[str]:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    skip = {
        "form",
        "application form",
        "questionnaire",
        "survey",
        "survey form",
        "declaration",
        "instructions",
        "government of india",
        "official use only",
    }
    colon_labels: list[str] = []
    plain_labels: list[str] = []
    for line in lines:
        if len(line) < 2 or len(line) > 90 or line.lower().startswith("http"):
            continue
        if _is_question_line(line) or _is_option_line(line):
            continue
        if re.fullmatch(r"[\d\s./:-]+", line):
            continue
        source = line.split(":", 1)[0] if ":" in line else line
        label = source.strip(" \t-*•_")
        if not label or len(label) > 60 or len(re.findall(r"\w+", label)) > 8:
            continue
        if label.lower() in skip or label.lower() in OPTION_WORDS or re.search(r"[.!?।]$", label):
            continue
        if re.search(r"\b(form|application)$", label.lower()):
            continue
        bucket = colon_labels if ":" in line else plain_labels
        if label not in bucket:
            bucket.append(label)
    return colon_labels + plain_labels


def _llm_generic_fields(text: str) -> list[dict]:
    numbered_lines = "\n".join(
        f"{index}: {line.strip()}"
        for index, line in enumerate(text.splitlines(), start=1)
        if line.strip()
    )[:3500]
    prompt = (
        "You are reading OCR text from an uploaded paper form or questionnaire photo. "
        "Use the text carefully and identify only the places where a person must write, choose, rate, or describe something. "
        "Rules: a single-answer MCQ with radio buttons or option lines is ONE mcq field with all choices in options; "
        "checkbox squares, tick boxes, select-all/choose-all/all-that-apply/more-than-one questions are ONE checkbox field with all choices in options; "
        "true/false or yes/no questions are ONE true_false field; "
        "feedback, comments, suggestions, descriptions, reasons, and complaints are ONE feedback field; "
        " rating or 1-to-5 scale questions are ONE rating field; dates are date fields; phone numbers are tel fields; everything else is text. "
        "Never turn instruction lines, headings, page numbers, option lines, or answer keys into fields. "
        "Do not invent fields. Use the language of the form. "
        'Return JSON only as {"fields":[{"label":"question or field label","type":"text|date|tel|mcq|checkbox|true_false|feedback|rating","options":[]}]}. '
        f"Numbered OCR lines follow:\n{numbered_lines}"
    )
    try:
        raw = llm.call_ollama(prompt)
    except Exception:
        return []
    match = re.search(r"\{.*\}", raw, flags=re.DOTALL)
    if not match:
        return []
    try:
        data = json.loads(match.group(0))
    except (TypeError, ValueError):
        return []
    items = data.get("fields", []) if isinstance(data, dict) else []
    if not isinstance(items, list):
        return []
    ocr_normalized = re.sub(r"\s+", " ", re.sub(r"[^\w\s]+", " ", text.lower())).strip()
    result: list[dict] = []
    for item in items:
        if not isinstance(item, dict):
            continue
        label = _clean_option(str(item.get("label", ""))).strip(" .:-")
        if not label or len(label) > 100 or len(label) < 3:
            continue
        if re.fullmatch(r"[\d\s.)\-]+", label) or _is_option_line(label) or label.lower() in OPTION_WORDS:
            continue
        if re.search(r"\b(form|application|instructions?|declaration)$", label.lower()):
            continue
        label_norm = _normalized_label(label)
        if not label_norm or label_norm not in ocr_normalized or _is_instruction_only(label):
            continue
        if any(_labels_match(label, existing["label"]) for existing in result):
            continue
        options = item.get("options", [])
        options = [_clean_option(str(value)) for value in options if str(value).strip()][:12] if isinstance(options, list) else []
        options = [
            option
            for option in options
            if option and _normalized_label(option) and _normalized_label(option) in ocr_normalized
        ]
        field_type = str(item.get("type") or item.get("question_type") or "").strip()
        field_type = _normalize_field_type(field_type, label, options)
        inferred_type = _infer_field_type(label, options)
        if inferred_type in {"feedback", "rating", "date", "tel"} and field_type != inferred_type:
            field_type = inferred_type
        if field_type == "rating":
            options = ["1", "2", "3", "4", "5"]
        elif field_type == "true_false" and not options:
            options = ["True", "False"]
        elif field_type not in CHOICE_TYPES:
            options = []
        result.append({"label": label, "type": field_type, "options": options})
    return result


def build_generic_template(text: str, language: str) -> dict:
    candidates: list[tuple[str, dict | str | None, list[str], str | None]] = []
    seen_labels: set[str] = set()

    def add_candidate(
        label: str,
        preferred: dict | str | None = None,
        options: list[str] | None = None,
        preferred_type: str | None = None,
    ) -> None:
        normalized = _normalized_label(label)
        if not normalized or normalized in seen_labels:
            return
        if any(_labels_match(label, candidate[0]) for candidate in candidates):
            return
        seen_labels.add(normalized)
        candidates.append((label.strip(), preferred, options or [], preferred_type))

    def normalized_label(value: object) -> str:
        return _normalized_label(value)

    question_items = _question_fields(text)
    option_values = {
        str(option).strip().lower()
        for item in question_items
        for option in item.get("options", [])
    }
    labels = [label for label in _generic_labels(text) if label.strip().lower() not in option_values]
    llm_items = _llm_generic_fields(text)
    source_items = [dict(item) for item in llm_items]
    heuristic_items = question_items + [{"label": label, "type": "text", "options": []} for label in labels]

    for item in source_items:
        normalized = normalized_label(item.get("label", ""))
        match = next(
            (
                candidate
                for candidate in question_items
                if normalized and _labels_match(normalized, candidate.get("label", ""))
            ),
            None,
        )
        if match and match.get("options"):
            item["options"] = match["options"]
            if match.get("type") in CHOICE_TYPES:
                item["type"] = match["type"]

    for item in heuristic_items:
        if any(_labels_match(item.get("label", ""), existing_item.get("label", "")) for existing_item in source_items):
            continue
        source_items.append(item)

    for item in source_items:
        label = str(item.get("label", "")).strip()
        canonical = _canonical_field(label)
        add_candidate(
            canonical["labels"]["en"] if canonical else label,
            canonical or item.get("type"),
            item.get("options", []),
            str(item.get("type", "")) if isinstance(item.get("type"), str) else None,
        )

    if not candidates:
        for label in ("Full name", "Date of birth", "Address", "Mobile number"):
            add_candidate(label, _canonical_field(label))

    fields = []
    used_ids: set[str] = set()
    for label, preferred, options, preferred_type in candidates[:24]:
        canonical = preferred if isinstance(preferred, dict) else None
        if canonical:
            field = dict(canonical)
            field_id = field["id"]
            if preferred_type in {"mcq", "checkbox", "true_false", "feedback", "rating"}:
                field["type"] = preferred_type
            if options and field.get("type") in CHOICE_TYPES:
                field["options"] = options
            aliases = list(field.get("aliases", []))
            if label not in aliases:
                aliases.insert(0, label)
            field["aliases"] = aliases
        else:
            field_id = _slugify(label)
            suffix = 2
            while field_id in used_ids:
                field_id = f"{_slugify(label)}_{suffix}"
                suffix += 1
            explicit_type = preferred_type or (preferred if isinstance(preferred, str) else None)
            field_type = explicit_type if explicit_type in FIELD_TYPES else _infer_field_type(label, options)
            if field_type == "true_false" and not options:
                options = ["True", "False"]
            elif field_type == "rating" and not options:
                options = ["1", "2", "3", "4", "5"]
            field = {
                "id": field_id,
                "labels": {"en": label, "te": label, "hi": label},
                "hints": {
                    "en": "Enter the value exactly as it appears on your document.",
                    "te": "మీ పత్రంలో ఉన్న విధంగానే విలువను నమోదు చేయండి.",
                    "hi": "मान्यता के अनुसार मान दर्ज करें।",
                },
                "type": field_type,
                "aliases": [label],
            }
            if field_type in CHOICE_TYPES and options:
                field["options"] = options
        if field_id in used_ids:
            continue
        used_ids.add(field_id)
        fields.append(field)

    fingerprint = "|".join([text[:2500], *[field["id"] for field in fields]])
    key = "uploaded-" + hashlib.sha256(fingerprint.encode("utf-8")).hexdigest()[:14]
    return {
        "key": key,
        "title": {
            "en": "Uploaded form",
            "te": "అప్\u200cలోడ్ చేసిన ఫారమ్",
            "hi": "अपलोड किया गया फ़ॉर्म",
        },
        "source_url": "",
        "keywords": [],
        "is_generic": True,
        "fields": fields,
    }


def ocr_image(data: bytes) -> str:
    image = Image.open(io.BytesIO(data)).convert("RGB")
    result, _ = get_ocr()(np.array(image))
    return "\n".join(str(item[1]) for item in (result or []))


def ocr_boxes(data: bytes) -> list[dict]:
    image = Image.open(io.BytesIO(data)).convert("RGB")
    result, _ = get_ocr()(np.array(image))
    items = []
    for item in result or []:
        polygon = item[0]
        box = [[float(point[0]), float(point[1])] for point in polygon] if polygon is not None else []
        items.append({"box": box, "text": str(item[1]), "confidence": float(item[2] or 0)})
    return items


def _is_questionnaire_text(text: str) -> bool:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    questions = sum(1 for line in lines if line.endswith(("?", "？")) or _is_question_line(line))
    options = sum(1 for line in lines if _is_option_line(line))
    return questions >= 2 or (questions >= 1 and options >= 2)


def infer_form_key(text: str) -> tuple[str | None, str]:
    if _is_questionnaire_text(text):
        return None, "unresolved"
    lowered = text.lower()
    scores = []
    for template in TEMPLATES:
        score = sum(1 for keyword in template["keywords"] if keyword.lower() in lowered)
        scores.append((score, template["key"]))
    scores.sort(reverse=True)
    if scores and scores[0][0] > 0:
        return scores[0][1], "keywords"

    keys = [template["key"] for template in TEMPLATES]
    prompt = (
        f"Choose the best form key from {keys}. If the text is not one of these forms, return none. "
        'Return JSON only with a single key field. OCR text follows:\n'
        f"{text[:2500]}"
    )
    try:
        raw = llm.call_ollama(prompt)
        match = re.search(r'"key"\s*:\s*"([^"]+)"', raw)
        if match and match.group(1).lower() == "none":
            return None, "unresolved"
        if match and match.group(1) in keys:
            return match.group(1), "ollama"
    except Exception:
        pass
    return None, "unresolved"


def extract_values(text: str, template: dict) -> dict[str, str]:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    lowered_lines = [line.lower() for line in lines]
    values: dict[str, str] = {}

    for field in template["fields"]:
        field_id = field["id"]
        if field_id == "mobile":
            match = re.search(r"\b[6-9]\d{9}\b", text)
            if match:
                values[field_id] = match.group(0)
                continue
        elif field_id == "date_of_birth":
            match = re.search(r"\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b", text)
            if match:
                values[field_id] = match.group(0)
                continue
        elif field_id == "aadhaar_number":
            match = re.search(r"\b\d{4}\s?\d{4}\s?\d{4}\b", text)
            if match:
                values[field_id] = match.group(0)
                continue
        elif field_id == "pan":
            match = re.search(r"\b[A-Z]{5}\d{4}[A-Z]\b", text, flags=re.IGNORECASE)
            if match:
                values[field_id] = match.group(0).upper()
                continue

        field_type = field.get("type")
        if field_type in CHOICE_TYPES and field.get("options"):
            options = [str(option) for option in field["options"]]
            checked: list[str] = []
            for line in lines:
                if not _is_checked_option_line(line):
                    continue
                cleaned = _clean_option(line)
                match = next((option for option in options if option.lower() == cleaned.lower()), None)
                if not match:
                    match = next((option for option in options if option.lower().startswith(cleaned.lower())), None)
                if match and match not in checked:
                    checked.append(match)
            if checked:
                values[field_id] = ", ".join(checked) if field_type == "checkbox" else checked[0]
                continue

        for index, line in enumerate(lines):
            lowered = lowered_lines[index]
            if _is_question_line(line) and ":" not in line:
                continue
            if not any(alias.lower() in lowered for alias in field.get("aliases", [])):
                continue
            candidate = line.split(":", 1)[-1] if ":" in line else line
            for alias in field.get("aliases", []):
                candidate = re.sub(re.escape(alias), "", candidate, flags=re.IGNORECASE)
            candidate = candidate.strip(" \t:-–—")
            if re.fullmatch(r"[\d\s.)\(-]*", candidate):
                candidate = ""
            if not candidate and index + 1 < len(lines):
                following = lines[index + 1].strip()
                if (
                    ":" not in following
                    and not _is_option_line(following)
                    and following not in field.get("options", [])
                    and not any(
                        alias.lower() in following.lower() for alias in field.get("aliases", [])
                    )
                ):
                    candidate = following
            if candidate and len(candidate) < 120:
                values[field_id] = candidate
                break

    return values


def local_question(field: dict, language_code_value: str) -> str:
    label = field["labels"].get(language_code_value, field["labels"]["en"])
    clean_label = label.strip().rstrip("?？")
    hint = field.get("hints", {}).get(language_code_value, "")
    field_id = field.get("id", "")
    field_type = field.get("type", "text")
    options = [str(option) for option in field.get("options", [])]

    if language_code_value == "te":
        if field_id == "date_of_birth":
            question = "దయచేసి మీ జన్మతేదీ చెప్పండి. మీరు రోజు, నెల, సంవత్సరం చెప్పవచ్చు. ఉదాహరణకు, 15 ఆగస్టు 2005."
        elif field_id == "mobile":
            question = f"{label} దయచేసి చెప్పండి. ఉదాహరణకు, 9876543210."
        elif field_type == "checkbox":
            question = f"{clean_label} కోసం వర్తించే వాటన్నింటినీ చెప్పండి. {' లేదా '.join(options)}".strip()
        elif field_type == "rating":
            question = f"{clean_label} కోసం 1 నుండి 5 వరకు రేట్ చేయండి.".strip()
        elif field_type in CHOICE_TYPES:
            question = f"{clean_label} దయచేసి ఎంచుకోండి. {' లేదా '.join(options)}".strip()
        elif field_type == "feedback":
            question = f"{label} గురించి మీ అభిప్రాయం లేదా వివరాలు చెప్పండి. {hint}".strip()
        else:
            question = f"{label} దయచేసి సాధారణ భాషలో చెప్పండి. {hint}".strip()
    elif language_code_value == "hi":
        if field_id == "date_of_birth":
            question = "कृपया अपनी जन्म तिथि बताएं। आप दिन, महीना और वर्ष बोल सकते हैं, जैसे 15 अगस्त 2005।"
        elif field_id == "mobile":
            question = f"कृपया {label} बताएं। जैसे, 9876543210।"
        elif field_type == "checkbox":
            question = f"कृपया {clean_label} में लागू होने वाले सभी विकल्प बताएं। {' या '.join(options)}".strip()
        elif field_type == "rating":
            question = f"कृपया {clean_label} के लिए 1 से 5 तक अंक दें।".strip()
        elif field_type in CHOICE_TYPES:
            question = f"कृपया {clean_label} चुनें। {' या '.join(options)}".strip()
        elif field_type == "feedback":
            question = f"कृपया {label} पर अपनी राय या विवरण बताएं। {hint}".strip()
        else:
            question = f"कृपया {label} आसान भाषा में बताएं। {hint}".strip()
    else:
        if field_id == "date_of_birth":
            question = "Could you please tell me your date of birth? You can say the day, month and year. For example, 15 August 2005."
        elif field_id == "mobile":
            question = f"What is your {label.lower()}? You can say it as ten digits, for example 9876543210."
        elif field_type == "checkbox":
            question = f"Which options apply to {clean_label.lower()}? Say all that apply. {' or '.join(options)}".strip()
        elif field_type == "rating":
            question = f"Please give a rating for {clean_label.lower()} from 1 to 5.".strip()
        elif field_type in CHOICE_TYPES:
            question = f"Which option applies to {clean_label.lower()}? {' or '.join(options)}".strip()
        elif field_type == "feedback":
            question = f"Please tell me your answer or feedback for {label.lower()}. You can speak freely. {hint}".strip()
        else:
            question = f"Could you tell me your {label.lower()}? {hint}".strip()
    return question.strip()


def missing_questions(template: dict, values: dict[str, str], language: str) -> list[dict]:
    code = language_code(language)
    result = []
    for field in template["fields"]:
        if values.get(field["id"]):
            continue
        result.append(
            {
                "id": field["id"],
                "label": field["labels"].get(code, field["labels"]["en"]),
                "question": local_question(field, code),
            }
        )
    return result


_MONTHS = {
    "january": 1,
    "jan": 1,
    "జనవరి": 1,
    "जनवरी": 1,
    "february": 2,
    "feb": 2,
    "ఫిబ్రవరి": 2,
    "फरवरी": 2,
    "march": 3,
    "మార్చి": 3,
    "मार्च": 3,
    "april": 4,
    "ఏప్రిల్": 4,
    "अप्रैल": 4,
    "may": 5,
    "మే": 5,
    "मई": 5,
    "june": 6,
    "జూన్": 6,
    "जून": 6,
    "july": 7,
    "జూలై": 7,
    "जुलाई": 7,
    "august": 8,
    "aug": 8,
    "ఆగస్టు": 8,
    "अगस्त": 8,
    "september": 9,
    "sep": 9,
    "sept": 9,
    "సెప్టెంబర్": 9,
    "सितंबर": 9,
    "october": 10,
    "oct": 10,
    "అక్టోబర్": 10,
    "अक्टूबर": 10,
    "november": 11,
    "nov": 11,
    "నవంబర్": 11,
    "नवंबर": 11,
    "december": 12,
    "dec": 12,
    "డిసెంబర్": 12,
    "दिसंबर": 12,
}

_AGENT_COPY = {
    "en": {
        "choose": "Tell me which form you want to work on, and I will guide you one field at a time.",
        "filled": "Done. I put {value} in {label}.",
        "filled_many": "Done. I filled {count} fields from that.",
        "confirm": "Please check it once and tell me if it looks right.",
        "issue": "I found a small issue: {message}",
        "confusion": "No problem. I can explain it more simply.",
        "review": "Let us review the answers before you finalize. Nothing will be submitted automatically.",
        "ready": "All required fields look complete. Please review them, then confirm in the form.",
        "ready_prompt": "Say review to check them, or tell me a field you want to change.",
        "switch_field": "Let us go back to {label}. {question}",
        "next_field": "Moving to the next field. {question}",
        "fallback": "I did not catch a field value in that. ",
        "clarify_field": "Please give a valid {label}. For vehicle class, say two-wheeler, bike, scooter, car, or LMV.",
        "source": "I will check the official source for that. Meanwhile, I can keep helping with the form.",
        "issue_required": "This field is still empty.",
        "issue_date": "Use a date like 15 August 2005 or 15/08/2005.",
        "issue_mobile": "Use a valid ten-digit Indian mobile number.",
        "issue_aadhaar": "Use a twelve-digit Aadhaar number.",
        "issue_pan": "Use a ten-character PAN, for example ABCDE1234F.",
        "issue_select": "Choose one of the available options.",
        "issue_mcq": "Choose one of the available options.",
        "issue_checkbox": "Choose one or more of the available options.",
        "issue_rating": "Give a rating from the available scale.",
        "issue_fixed": "That looks valid now. Thank you for checking it.",
        "no_field": "I can explain the form, but I need to know which field you mean.",
        "progress": "You have filled {filled} of {total} fields.",
    },
    "te": {
        "choose": "ఏ ఫారమ్\u200cపై పని చేయాలనుకుంటున్నారో చెప్పండి. నేను ఒక్క ఫీల్డ్\u200cగా మార్గనిర్దేశం చేస్తాను.",
        "filled": "పూర్తయింది. {value} ని {label} లో నమోదు చేశాను.",
        "filled_many": "పూర్తయింది. ఆ మాటల నుంచి {count} ఫీల్డ్\u200cలను నమోదు చేశాను.",
        "confirm": "దయచేసి ఒకసారి తనిఖీ చేసి సరిగ్గా ఉందో చెప్పండి.",
        "issue": "ఒక చిన్న సమస్య కనిపించింది: {message}",
        "confusion": "పర్వాలేదు. నేను దీన్ని మరింత సులభంగా వివరిస్తాను.",
        "review": "చివరి ధృవీకరణకు ముందు సమాధానాలను సమీక్షిద్దాం. ఏదీ స్వయంచాలకంగా సమర్పించబడదు.",
        "ready": "అన్ని అవసరమైన ఫీల్డ్\u200cలు పూర్తయ్యాయి. దయచేసి వాటిని సమీక్షించి ఫారమ్\u200cలో ధృవీకరించండి.",
        "ready_prompt": "వాటిని తనిఖీ చేయాలంటే సమీక్ష అని చెప్పండి, లేదా మార్చాలనుకున్న ఫీల్డ్ చెప్పండి.",
        "switch_field": "{label} ఫీల్డ్\u200cకి తిరిగి వెళ్దాం. {question}",
        "next_field": "తదుపరి ఫీల్డ్\u200cకి వెళ్తున్నాను. {question}",
        "fallback": "ఆ మాటల్లో ఫీల్డ్ విలువ రాలేదు. ",
        "clarify_field": "దయచేసి {label} కి సరియైన సమాధానం ఇవ్వండి. వాహన తరగతి కోసం టూ-వీలర్, బైక్, స్కూటర్, కారు లేదా LMV అని చెప్పండి.",
        "source": "దీని కోసం అధికారిక మూలాన్ని తనిఖీ చేస్తాను. ఇంతలో ఫారమ్\u200cలో సహాయం చేస్తూనే ఉంటాను.",
        "issue_required": "ఈ ఫీల్డ్ ఇంకా ఖాళీగా ఉంది.",
        "issue_date": "15 ఆగస్టు 2005 లేదా 15/08/2005 వంటి తేదీని చెప్పండి.",
        "issue_mobile": "చెల్లుబాటు అయ్యే పది అంకెల మొబైల్ నంబర్\u200cని చెప్పండి.",
        "issue_aadhaar": "పన్నెండు అంకెల ఆధార్ సంఖ్యను చెప్పండి.",
        "issue_pan": "ABCDE1234F వంటి పది అక్షరాల PANని చెప్పండి.",
        "issue_select": "అందుబాటులో ఉన్న ఎంపికల్లో ఒకటి ఎంచుకోండి.",
        "issue_mcq": "అందుబాటులో ఉన్న ఎంపికల్లో ఒకటి ఎంచుకోండి.",
        "issue_checkbox": "అందుబాటులో ఉన్న ఎంపికల్లో ఒకటి లేదా ఎక్కువ ఎంచుకోండి.",
        "issue_rating": "ఇచ్చిన స్కోరులో ఒకటి ఎంచుకోండి.",
        "issue_fixed": "ఇప్పుడు ఇది సరిగ్గా ఉంది. తనిఖీ చేసినందుకు ధన్యవాదాలు.",
        "no_field": "నేను ఫారమ్\u200cను వివరించగలను, కానీ ఏ ఫీల్డ్ గురించి చెబుతున్నారో తెలుసుకోవాలి.",
        "progress": "మీరు {total} ఫీల్డ్\u200cలలో {filled} నమోదు చేశారు.",
    },
    "hi": {
        "choose": "बताएं कि आप किस फॉर्म पर काम करना चाहते हैं, मैं एक-एक फ़ील्ड में मदद करूँगा।",
        "filled": "हो गया। मैंने {value} को {label} में भर दिया।",
        "filled_many": "हो गया। मैंने उस बात से {count} फ़ील्ड भर दी।",
        "confirm": "कृपया एक बार जांचें और बताएं कि यह सही लगता है या नहीं।",
        "issue": "एक छोटी समस्या मिली: {message}",
        "confusion": "कोई बात नहीं। मैं इसे और आसान भाषा में समझाऊँगा।",
        "review": "अंतिम पुष्टि से पहले उत्तरों की समीक्षा कर लें। कुछ भी स्वतः जमा नहीं किया जाएगा।",
        "ready": "सभी आवश्यक फ़ील्ड भर गई हैं। कृपया उन्हें देखें और फॉर्म में पुष्टि करें।",
        "ready_prompt": "जांचने के लिए समीक्षा कहें, या वह फ़ील्ड बताएं जिसे बदलना है।",
        "switch_field": "{label} फ़ील्ड पर वापस चलते हैं। {question}",
        "next_field": "अगले फ़ील्ड पर जा रहा हूँ। {question}",
        "fallback": "उस बात में मुझे फ़ील्ड का मान नहीं मिला। ",
        "clarify_field": "कृपया {label} का मान्य उत्तर दें। वाहन श्रेणी के लिए दोपहिया, बाइक, स्कूटर, कार या LMV बताएं।",
        "source": "मैं इसके लिए अधिकृत स्रोत देखूँगा। बीच में मैं फॉर्म में मदद करता रहूँगा।",
        "issue_required": "यह फ़ील्ड अभी खाली है।",
        "issue_date": "15 अगस्त 2005 या 15/08/2005 जैसी तारीख बताएं।",
        "issue_mobile": "मान्य दस अंकों का भारतीय मोबाइल नंबर बताएं।",
        "issue_aadhaar": "बारह अंकों का आधार नंबर बताएं।",
        "issue_pan": "ABCDE1234F जैसा दस अक्षरों का PAN बताएं।",
        "issue_select": "उपलब्ध विकल्पों में से एक चुनें।",
        "issue_mcq": "उपलब्ध विकल्पों में से एक चुनें।",
        "issue_checkbox": "उपलब्ध विकल्पों में से एक या अधिक चुनें।",
        "issue_rating": "दिए गए अंकों में से एक चुनें।",
        "issue_fixed": "अब यह सही लगता है। जाँच करने के लिए धन्यवाद।",
        "no_field": "मैं फ़ॉर्म समझा सकता हूँ, लेकिन मुझे बताएँ कि आप किस फ़ील्ड के बारे में पूछ रहे हैं।",
        "progress": "आपने {total} में से {filled} फ़ील्ड भर दी हैं।",
    },
}


def _copy(code: str, key: str, **values: str) -> str:
    text = _AGENT_COPY.get(code, _AGENT_COPY["en"]).get(key, _AGENT_COPY["en"].get(key, ""))
    for name, value in values.items():
        text = text.replace("{" + name + "}", value)
    return text


def _field_label(field: dict, code: str) -> str:
    return field["labels"].get(code, field["labels"]["en"])


def _parse_natural_date(value: str) -> str | None:
    text = re.sub(r"\b(\d{1,2})(?:st|nd|rd|th)\b", r"\1", value.strip().lower())
    numeric = re.search(r"\b(\d{1,2})[-/ ](\d{1,2})[-/ ](\d{2,4})\b", text)
    if not numeric:
        numeric = re.search(r"\b(\d{4})-(\d{1,2})-(\d{1,2})\b", text)
        if numeric:
            numeric = (numeric.group(3), numeric.group(2), numeric.group(1))
    if numeric:
        day, month, year = (int(part) for part in numeric.groups())
        if year < 100:
            year += 2000
        try:
            return date(year, month, day).strftime("%d/%m/%Y")
        except ValueError:
            return None

    day_match = re.search(r"\b(\d{1,2})\b", text)
    if not day_match:
        return None
    day = int(day_match.group(1))
    for month_name, month in _MONTHS.items():
        if re.search(re.escape(month_name), text):
            year_matches = re.findall(r"\b(?:19\d{2}|20\d{2}|\d{2})\b", text)
            if not year_matches:
                return None
            year = int(year_matches[-1])
            if year < 100:
                year += 2000
            try:
                return date(year, month, day).strftime("%d/%m/%Y")
            except ValueError:
                return None
    return None


def _normalize_mobile(value: str) -> str | None:
    digits = re.sub(r"\D", "", value)
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if len(digits) != 10 or digits[0] not in "6789":
        return None
    return digits


def _normalize_aadhaar(value: str) -> str | None:
    digits = re.sub(r"\D", "", value)
    return digits if len(digits) == 12 else None


def _normalize_pan(value: str) -> str | None:
    match = re.search(r"\b([A-Z]{5}\d{4}[A-Z])\b", value, flags=re.IGNORECASE)
    return match.group(1).upper() if match else None


def _clean_candidate(value: str) -> str:
    candidate = value.strip(" \t:-–—.,;")
    candidate = re.sub(r"^(?:is|hai|అయిన|है)\s+", "", candidate, flags=re.IGNORECASE).strip()
    candidate = re.sub(
        r"\s+and\s+(?:my\s+)?(?:mobile|phone|name|date of birth|dob|aadhaar|pan)\b.*$",
        "",
        candidate,
        flags=re.IGNORECASE,
    )
    return candidate.strip(" \t:-–—.,;")


def _add_update(
    updates: list[dict],
    fields: dict[str, dict],
    field_id: str,
    value: str,
    reason: str,
    confidence: float,
) -> None:
    if field_id not in fields or not value:
        return
    if any(item["field"] == field_id for item in updates):
        return
    updates.append(
        {
            "field": field_id,
            "value": value,
            "confidence": confidence,
            "reason": reason,
        }
    )


def extract_utterance_updates(text: str, template: dict, code: str) -> list[dict]:
    message = text.strip()
    fields = {field["id"]: field for field in template["fields"]}
    updates: list[dict] = []
    month_names = sorted(_MONTHS, key=len, reverse=True)
    month_pattern = "|".join(re.escape(name) for name in month_names)
    date_pattern = (
        rf"\d{{1,2}}\s*(?:{month_pattern})\s*\d{{2,4}}|"
        rf"(?:{month_pattern})\s*\d{{1,2}},?\s*\d{{2,4}}|"
        r"\d{1,2}[-/ ]\d{1,2}[-/ ]\d{2,4}|\d{4}-\d{1,2}-\d{1,2}"
    )
    spoken = re.sub(r"\b(\d{1,2})(?:st|nd|rd|th)\b", r"\1", message, flags=re.IGNORECASE)

    name_fields = [field_id for field_id in ("full_name", "legal_name") if field_id in fields]
    for field_id in name_fields:
        patterns = {
            "en": r"(?:my name is|name is|i am)\s+([A-Za-z][A-Za-z .'-]{1,80}?)(?=\s*(?:,|;|\.|\band\b|$))",
            "te": r"(?:నా పేరు|పేరు)\s+([^\d,;।\.]+?)(?=\s*(?:[.।]|,|;|$))",
            "hi": r"(?:मेरा नाम|नाम)\s+([^\d,;।\.]+?)(?=\s*(?:[.।]|,|;|$))",
        }
        match = re.search(patterns.get(code, patterns["en"]), message, flags=re.IGNORECASE)
        if match:
            _add_update(updates, fields, field_id, _clean_candidate(match.group(1)), "spoken name", 0.95)

    if "date_of_birth" in fields:
        terms = r"born on|date of birth(?: is)?|dob(?: is)?|జన్మతేదీ|जन्म तिथि"
        match = re.search(
            rf"(?:{terms})\s*[:\-]?\s*({date_pattern})",
            spoken,
            flags=re.IGNORECASE,
        )
        if match:
            parsed = _parse_natural_date(match.group(1))
            if parsed:
                _add_update(updates, fields, "date_of_birth", parsed, "spoken date", 0.97)

    if "mobile" in fields:
        match = re.search(
            r"(?:mobile(?: number)?(?: is)?|phone(?: number)?(?: is)?|మొబైల్(?:\s+నంబర్)?|मोबाइल(?:\s+नंबर)?)\s*[:\-]?\s*([+\d][\d\s-]{8,16})",
            message,
            flags=re.IGNORECASE,
        )
        if match:
            parsed = _normalize_mobile(match.group(1))
            if parsed:
                _add_update(updates, fields, "mobile", parsed, "spoken mobile number", 0.98)

    if "aadhaar_number" in fields:
        match = re.search(r"(?<!\d)(\d{4}[\s-]?\d{4}[\s-]?\d{4})(?!\d)", message)
        if match:
            parsed = _normalize_aadhaar(match.group(1))
            if parsed:
                _add_update(updates, fields, "aadhaar_number", parsed, "spoken Aadhaar number", 0.98)

    if "pan" in fields:
        parsed = _normalize_pan(message)
        if parsed:
            _add_update(updates, fields, "pan", parsed, "spoken PAN", 0.98)

    if "address" in fields:
        match = re.search(
            r"(?:address(?: is)?|చిరునామా|पता)\s*[:\-]?\s+(.{4,180})",
            message,
            flags=re.IGNORECASE,
        )
        if match:
            parsed = _clean_candidate(match.group(1))
            if parsed:
                _add_update(updates, fields, "address", parsed, "spoken address", 0.92)

    if "application_type" in fields:
        options = fields["application_type"].get("options", [])
        lowered = message.lower()
        if "fresh" in lowered or "కొత్త" in message or "नया" in message:
            value = next((item for item in options if item.lower().startswith("fresh")), None)
            if value:
                _add_update(updates, fields, "application_type", value, "spoken application type", 0.94)
        elif "reissue" in lowered or "పునఃజారీ" in message or "पुनः" in message:
            value = next((item for item in options if "reissue" in item.lower()), None)
            if value:
                _add_update(updates, fields, "application_type", value, "spoken application type", 0.94)

    if "vehicle_class" in fields:
        vehicle_value = _vehicle_class_value(message)
        if vehicle_value:
            _add_update(updates, fields, "vehicle_class", vehicle_value, "spoken vehicle class", 0.94)

    for field in template["fields"]:
        field_id = field["id"]
        if any(item["field"] == field_id for item in updates):
            continue
        aliases = sorted(field.get("aliases", []), key=len, reverse=True)
        for alias in aliases:
            match = re.search(
                rf"(?:^|\s){re.escape(alias)}\s*(?:is|:|-)?\s*(.{{1,120}}?)(?=$|[;,]|\s+and\s+)",
                message,
                flags=re.IGNORECASE,
            )
            if not match:
                continue
            candidate = _clean_candidate(match.group(1))
            if field.get("type") == "date":
                candidate = _parse_natural_date(candidate) or ""
            elif field_id in {"mobile", "aadhaar_number", "pan"}:
                if field_id == "mobile":
                    candidate = _normalize_mobile(candidate) or ""
                elif field_id == "aadhaar_number":
                    candidate = _normalize_aadhaar(candidate) or ""
                else:
                    candidate = _normalize_pan(candidate) or ""
            if candidate:
                _add_update(updates, fields, field_id, candidate, f"matched {alias}", 0.88)
            break

    return updates


def validate_values(template: dict, values: dict[str, str], code: str) -> list[dict]:
    issues: list[dict] = []
    for field in template["fields"]:
        field_id = field["id"]
        value = str(values.get(field_id, "") or "").strip()
        label = _field_label(field, code)
        issue_type = ""
        if not value:
            issue_type = "required"
        elif field.get("type") == "date" and not _parse_natural_date(value):
            issue_type = "date"
        elif field_id == "mobile" and not _normalize_mobile(value):
            issue_type = "mobile"
        elif field_id == "aadhaar_number" and not _normalize_aadhaar(value):
            issue_type = "aadhaar"
        elif field_id == "pan" and not _normalize_pan(value):
            issue_type = "pan"
        elif field.get("type") == "checkbox" and field.get("options"):
            selected = [part.strip() for part in re.split(r"[,;|]", value) if part.strip()]
            if not selected or any(part not in field["options"] for part in selected):
                issue_type = "checkbox"
        elif field.get("type") in {"select", "mcq", "true_false", "rating"} and field.get("options") and value not in field["options"]:
            issue_type = "mcq" if field.get("type") != "rating" else "rating"
        if issue_type:
            issues.append(
                {
                    "field": field_id,
                    "label": label,
                    "type": issue_type,
                    "message": _copy(code, f"issue_{issue_type}"),
                }
            )
    return issues


def _is_confusion(message: str) -> bool:
    lowered = message.lower()
    markers = [
        "don't understand",
        "do not understand",
        "confused",
        "repeat",
        "say again",
        "what do you mean",
        "అర్థం కాలేదు",
        "మళ్లీ చెప్పండి",
        "గందరగోళం",
        "समझ नहीं आया",
        "फिर से बोलें",
        "भ्रम",
    ]
    return any(marker in lowered for marker in markers)


def _is_review(message: str) -> bool:
    lowered = message.lower()
    markers = [
        "review",
        "check answers",
        "before submit",
        "ready to submit",
        "confirm",
        "సమీక్ష",
        "తనిఖీ",
        "ధృవీకరణ",
        "समीक्षा",
        "जांच",
        "पुष्टि",
    ]
    return any(marker in lowered for marker in markers)


def _is_short_ack(message: str) -> bool:
    value = _clean_candidate(message).lower().strip(" .!?")
    return value in {
        "yes", "no", "ok", "okay", "thanks", "thank you", "ok thanks", "okay thanks", "thanks a lot", "next", "continue", "done",
        "అవును", "కాదు", "సరే", "ధన్యవాదాలు", "हाँ", "नहीं", "ठीक", "आगे", "धन्यवाद",
    }


_FIELD_SYNONYMS = {
    "full_name": ["name", "your name", "full name"],
    "date_of_birth": ["dob", "birth date", "date of birth", "birthday"],
    "address": ["address", "residential address", "current address"],
    "mobile": ["mobile", "phone", "mobile number", "phone number"],
    "vehicle_class": ["vehicle", "vehicle class", "class of vehicle"],
    "application_type": ["application type"],
    "aadhaar_number": ["aadhaar", "aadhaar number", "uid"],
    "pan": ["pan", "pan card", "pan number"],
}


def _has_navigation_markers(message: str) -> bool:
    lowered = message.lower()
    markers = [
        "go back", "back", "previous", "change", "edit", "redo", "again", "forgot", "forgotten",
        "missed", "left out", "skip", "next field", "move on", "correct", "wrong", "not right",
        "replace", "వెనక్కి", "మార్చు", "సరిదిద్దు", "మర్చిపోయ", "తప్పిపో", "మళ్లీ", "తదుపరి",
        "వాపస్", "पिछला", "बदलें", "सुधारें", "भूल", "छूट", "फिर से", "अगला", "वापस",
    ]
    return any(marker in lowered for marker in markers)


def _find_referenced_field(message: str, template: dict) -> dict | None:
    lowered = message.lower()
    best: dict | None = None
    best_length = 0
    for field in template["fields"]:
        candidates = [str(value) for value in field.get("labels", {}).values()]
        candidates.extend(str(value) for value in field.get("aliases", []))
        candidates.extend(_FIELD_SYNONYMS.get(field["id"], []))
        for candidate in candidates:
            value = candidate.strip().lower()
            if len(value) < 3 or value not in lowered:
                continue
            if len(value) > best_length:
                best = field
                best_length = len(value)
    return best


def _previous_field_id(template: dict, history: list[dict]) -> str | None:
    asked = [
        str(item.get("asked_field"))
        for item in history
        if isinstance(item, dict) and item.get("role") == "assistant" and item.get("asked_field")
    ]
    if len(asked) >= 2 and asked[-2] != asked[-1]:
        return asked[-2]
    missing = missing_questions(template, {}, "en")
    return missing[0]["id"] if missing else None


def _field_question(template: dict, field_id: str, code: str) -> dict:
    field = fields_by_id(template, field_id)
    return {
        "id": field_id,
        "label": _field_label(field, code),
        "question": local_question(field, code),
    }


def _vehicle_class_value(message: str) -> str | None:
    lowered = message.lower()
    if re.search(r"(?:two|2)[- ]?\s*wheeler|\b2\s*w\b|bike|motorcycle|motorbike|scooter|moped|టూ.?వీలర్|బైక్|స్కూటర్|दोपहिया|बाइक|स्कूटर", lowered):
        return "Two-wheeler"
    if re.search(r"\blmv\b|light motor vehicle|car|four[- ]?wheeler|suv|taxi|van|లైట్ మోటార్|కారు|लाइट मोटर|कार|चार पहिया", lowered):
        return "Light motor vehicle"
    return None


def _bare_answer_update(message: str, field: dict) -> dict | None:
    value = _clean_candidate(message)
    field_id = field["id"]
    field_type = field.get("type")
    choice_field = field_type in {"select", "mcq", "checkbox", "true_false", "rating"}
    if not value or len(value) > 180:
        return None
    if not choice_field and _is_short_ack(message):
        return None
    if _is_explanation(message) or _is_review(message):
        return None
    lowered = value.lower()
    raw_lowered = message.strip().lower()
    candidate = value
    if field_id == "vehicle_class":
        candidate = _vehicle_class_value(message) or ""
    elif field_type == "date":
        candidate = _parse_natural_date(candidate) or ""
    elif field_id == "mobile":
        candidate = _normalize_mobile(candidate) or ""
    elif field_id == "aadhaar_number":
        candidate = _normalize_aadhaar(candidate) or ""
    elif field_id == "pan":
        candidate = _normalize_pan(candidate) or ""
    elif field_type == "true_false":
        if raw_lowered in {"yes", "y", "true", "haan", "हाँ", "हा", "అవును"}:
            candidate = "True"
        elif raw_lowered in {"no", "n", "false", "नहीं", "ना", "లేదు"}:
            candidate = "False"
        else:
            candidate = ""
    elif field_type == "rating":
        match = re.search(r"\b([1-5])\b", message)
        candidate = match.group(1) if match else ""
    elif field_type == "checkbox" and field.get("options"):
        options = [str(option) for option in field["options"]]
        exact = next((option for option in options if option.lower() == lowered), None)
        if exact:
            candidate = exact
        else:
            matches: list[str] = []
            for token in re.split(r"\s*(?:,|;|\||&|\+|\band\b|\band/or\b)\s*", value, flags=re.IGNORECASE):
                token = token.strip(" .:-")
                if not token:
                    continue
                token_lowered = token.lower()
                match = next((option for option in options if option.lower() == token_lowered), None)
                if not match:
                    match = next((option for option in options if option.lower().startswith(token_lowered)), None)
                if not match:
                    letter = re.fullmatch(r"(?:option\s*)?([a-h])", token_lowered)
                    if letter:
                        index = ord(letter.group(1)) - ord("a")
                        if index < len(options):
                            match = options[index]
                if match and match not in matches:
                    matches.append(match)
            candidate = ", ".join(matches)
    elif field_type in {"select", "mcq"} and field.get("options"):
        options = [str(option) for option in field["options"]]
        match = next((option for option in options if option.lower() == lowered), None)
        if not match:
            match = next((option for option in options if option.lower().startswith(lowered)), None)
        if not match:
            letter = re.fullmatch(r"(?:option\s*)?([a-h])", raw_lowered)
            if letter:
                index = ord(letter.group(1)) - ord("a")
                if index < len(options):
                    match = options[index]
        candidate = match or ""
    if not candidate:
        return None
    return {
        "field": field_id,
        "value": candidate,
        "confidence": 0.9,
        "reason": "answer to previous question",
    }


def _looks_like_question(message: str) -> bool:
    return "?" in message or bool(
        re.match(
            r"^(what|which|when|where|why|how|can|do|does|is|are|should|యేది|ఎప్పుడు|ఎలా|కావాలా|क्या|कैसे|कब|कहाँ)",
            message.strip(),
            flags=re.IGNORECASE,
        )
    )


def _next_question(
    template: dict,
    values: dict[str, str],
    language: str,
    history: list[dict],
) -> dict | None:
    questions = missing_questions(template, values, language)
    if not questions:
        return None
    asked = {
        str(item.get("asked_field"))
        for item in history[-8:]
        if isinstance(item, dict) and item.get("asked_field")
    }
    fresh = [item for item in questions if item["id"] not in asked]
    return fresh[0] if fresh else questions[0]


def _is_explanation(message: str) -> bool:
    lowered = message.lower()
    markers = [
        "explain this field",
        "explain",
        "what is this",
        "what does",
        "why do i need",
        "why",
        "ఈ ఫీల్డ్",
        "వివరించండి",
        "ఎందుకు",
        "అర్థం ఏమిటి",
        "क्यों",
        "क्या मतलब",
        "समझाएं",
    ]
    return any(marker in lowered for marker in markers)


def _progress(template: dict | None, values: dict[str, str]) -> dict:
    fields = template["fields"] if template else []
    filled = sum(1 for field in fields if str(values.get(field["id"], "") or "").strip())
    total = len(fields)
    return {
        "filled": filled,
        "total": total,
        "percent": int(round(filled * 100 / total)) if total else 0,
    }


def _history_field(history: list[dict]) -> str | None:
    for item in reversed(history):
        if not isinstance(item, dict) or item.get("role") != "assistant":
            continue
        asked = item.get("asked_field")
        if asked:
            return str(asked)
        issues = item.get("validation_issues") or item.get("validationIssues") or []
        if isinstance(issues, list):
            for issue in issues:
                if isinstance(issue, dict) and issue.get("field"):
                    return str(issue["field"])
    return None


def _resolve_field(message: str, template: dict, values: dict[str, str], history: list[dict], code: str) -> dict | None:
    lowered = message.lower()
    for field in template["fields"]:
        candidates = list(field.get("aliases", []))
        candidates.extend(str(label) for label in field.get("labels", {}).values())
        candidates.extend(str(hint) for hint in field.get("hints", {}).values())
        if any(str(candidate).lower() in lowered for candidate in candidates if str(candidate).strip()):
            return field
    field_id = _history_field(history)
    if field_id:
        return fields_by_id(template, field_id)
    missing = missing_questions(template, values, code)
    if missing:
        return fields_by_id(template, missing[0]["id"])
    return None


def _resolved_issue_fields(history: list[dict], current_issues: list[dict]) -> list[str]:
    current = {str(issue.get("field")) for issue in current_issues if isinstance(issue, dict)}
    previous: set[str] = set()
    for item in history:
        if not isinstance(item, dict) or item.get("role") != "assistant":
            continue
        issues = item.get("validation_issues") or item.get("validationIssues") or []
        if not isinstance(issues, list):
            continue
        for issue in issues:
            if isinstance(issue, dict) and issue.get("field"):
                previous.add(str(issue["field"]))
    return [field for field in previous - current if field]


def _emotion_prefix(emotion_data: dict) -> str:
    acknowledgement = str(emotion_data.get("ack") or "").strip()
    return f"{acknowledgement} " if acknowledgement else ""


def _finish(
    result: dict,
    template: dict | None,
    values: dict[str, str],
    emotion_data: dict,
    model: str | None = None,
) -> dict:
    result["emotion"] = emotion_data.get("emotion", "neutral")
    result["tone"] = emotion_data.get("tone", "")
    result["pace"] = emotion_data.get("pace", 1)
    result["progress"] = _progress(template, values)
    if model:
        result["model"] = model
    return result


def converse(
    message: str,
    form_key: str | None,
    values: dict[str, str] | None,
    language: str,
    history: list[dict] | None = None,
    model: str | None = None,
) -> dict:
    code = language_code(language)
    text = message.strip()
    template = get_template(form_key)
    history = history or []
    current = {key: str(value or "") for key, value in (values or {}).items()}
    emotion_data = emotion.detect_emotion(text, language)
    prefix = _emotion_prefix(emotion_data)

    if not template:
        return _finish(
            {
                "language": language,
                "intent": "form_required",
                "text": _copy(code, "choose"),
                "field_updates": [],
                "values": current,
                "validation_issues": [],
                "question": None,
                "requires_review": False,
                "submitted": False,
            },
            None,
            current,
            emotion_data,
        )

    issues = validate_values(template, current, code)

    if _is_explanation(text):
        field = _resolve_field(text, template, current, history, code)
        if field:
            label = _field_label(field, code)
            hint = str(field.get("hints", {}).get(code, ""))
            title = template["title"].get(code, template["title"]["en"])
            guidance = llm.generate_agent_guidance(
                text,
                label,
                hint,
                title,
                language,
                tone_hint=emotion_data["tone"],
                model=model,
            )
            question = _next_question(template, current, language, history)
            reply = f"{prefix}{guidance['text']}"
            if question:
                reply += " " + question["question"]
                question["asked_field"] = question["id"]
            return _finish(
                {
                    "language": language,
                    "intent": "field_explanation",
                    "text": reply.strip(),
                    "field_updates": [],
                    "values": current,
                    "validation_issues": issues,
                    "question": question,
                    "requires_review": False,
                    "submitted": False,
                },
                template,
                current,
                emotion_data,
                guidance["model"],
            )
        question = _next_question(template, current, language, history)
        reply = f"{prefix}{_copy(code, 'no_field')}"
        if question:
            reply += " " + question["question"]
            question["asked_field"] = question["id"]
        return _finish(
            {
                "language": language,
                "intent": "field_explanation",
                "text": reply.strip(),
                "field_updates": [],
                "values": current,
                "validation_issues": issues,
                "question": question,
                "requires_review": False,
                "submitted": False,
            },
            template,
            current,
            emotion_data,
        )

    if _is_confusion(text):
        question = _next_question(template, current, language, history)
        reply = f"{prefix}{_copy(code, 'confusion')}"
        if question:
            reply += " " + question["question"]
            question["asked_field"] = question["id"]
        return _finish(
            {
                "language": language,
                "intent": "confusion",
                "text": reply.strip(),
                "field_updates": [],
                "values": current,
                "validation_issues": issues,
                "question": question,
                "requires_review": False,
                "submitted": False,
            },
            template,
            current,
            emotion_data,
        )

    if _is_review(text):
        reply = f"{prefix}{_copy(code, 'ready' if not issues else 'review')}"
        if issues:
            reply += " " + " ".join(f"{item['label']}: {item['message']}" for item in issues[:3])
        return _finish(
            {
                "language": language,
                "intent": "review",
                "text": reply.strip(),
                "field_updates": [],
                "values": current,
                "validation_issues": issues,
                "question": None,
                "requires_review": True,
                "submitted": False,
            },
            template,
            current,
            emotion_data,
        )

    if _has_navigation_markers(text):
        lowered = text.lower()
        forward = any(marker in lowered for marker in ["next field", "move on", "skip", "తదుపరి", "अगला"])
        backward = any(marker in lowered for marker in ["go back", "back", "previous", "వెనక్కి", "पिछला", "वापस"])
        referenced = _find_referenced_field(text, template)
        current_asked = _history_field(history)
        if referenced:
            target_id = referenced["id"]
        elif forward:
            next_question = _next_question(template, current, language, history)
            target_id = next_question["id"] if next_question else None
        elif backward:
            target_id = _previous_field_id(template, history)
        elif current_asked:
            target_id = current_asked
        else:
            target_id = _previous_field_id(template, history)
        if target_id:
            question = _field_question(template, target_id, code)
            copy_key = "next_field" if forward and not referenced else "switch_field"
            reply = f"{prefix}{_copy(code, copy_key, label=question['label'], question=question['question'])}"
            question["asked_field"] = target_id
            return _finish(
                {
                    "language": language,
                    "intent": "field_switch",
                    "text": reply.strip(),
                    "field_updates": [],
                    "values": current,
                    "validation_issues": issues,
                    "question": question,
                    "requires_review": False,
                    "submitted": False,
                },
                template,
                current,
                emotion_data,
            )

    updates = extract_utterance_updates(text, template, code)
    if not updates and (_has_navigation_markers(text) or _find_referenced_field(text, template)):
        route = llm.classify_form_intent(
            text,
            [
                {"id": field["id"], "label": _field_label(field, code)}
                for field in template["fields"]
            ],
            language,
            model,
        )
        route_field = route.get("field_id") or ""
        route_current = _history_field(history)
        points_to_other_field = bool(route_field) and route_field != route_current
        if (
            route["intent"] in {"switch", "navigation"}
            or (route["intent"] == "answer" and points_to_other_field)
        ) and any(field["id"] == route_field for field in template["fields"]):
            question = _field_question(template, route_field, code)
            reply = f"{prefix}{_copy(code, 'switch_field', label=question['label'], question=question['question'])}"
            question["asked_field"] = route_field
            return _finish(
                {
                    "language": language,
                    "intent": "field_switch",
                    "text": reply.strip(),
                    "field_updates": [],
                    "values": current,
                    "validation_issues": issues,
                    "question": question,
                    "requires_review": False,
                    "submitted": False,
                },
                template,
                current,
                emotion_data,
                route.get("model"),
            )
        if route["intent"] == "review":
            return _finish(
                {
                    "language": language,
                    "intent": "review",
                    "text": f"{prefix}{_copy(code, 'ready' if not issues else 'review')}".strip(),
                    "field_updates": [],
                    "values": current,
                    "validation_issues": issues,
                    "question": None,
                    "requires_review": True,
                    "submitted": False,
                },
                template,
                current,
                emotion_data,
                route.get("model"),
            )
    if not updates and not _looks_like_question(text):
        target_field_id = _history_field(history)
        if target_field_id:
            bare_update = _bare_answer_update(text, fields_by_id(template, target_field_id))
            if bare_update:
                updates = [bare_update]
    if updates:
        for item in updates:
            current[item["field"]] = item["value"]
        issues = validate_values(template, current, code)
        first = updates[0]
        label = _field_label(fields_by_id(template, first["field"]), code)
        reply = f"{prefix}{_copy(code, 'filled', value=first['value'], label=label)}"
        if len(updates) > 1:
            reply = f"{prefix}{_copy(code, 'filled_many', count=str(len(updates)))}"
        updated_fields = {item["field"] for item in updates}
        update_issue = next((item for item in issues if item["field"] in updated_fields), None)
        resolved = _resolved_issue_fields(history, issues)
        if update_issue:
            reply += " " + _copy(code, "issue", message=update_issue["message"])
        else:
            reply += " " + _copy(code, "confirm")
        if resolved and not update_issue:
            reply += " " + _copy(code, "issue_fixed")
        question = _next_question(template, current, language, history)
        if question:
            reply += " " + question["question"]
            question["asked_field"] = question["id"]
        else:
            reply += " " + _copy(code, "ready_prompt")
        return _finish(
            {
                "language": language,
                "intent": "field_update",
                "text": reply.strip(),
                "field_updates": updates,
                "values": current,
                "validation_issues": issues,
                "question": question,
                "requires_review": not bool(question),
                "submitted": False,
            },
            template,
            current,
            emotion_data,
        )

    target_field_id = _history_field(history)
    if target_field_id and not _looks_like_question(text) and not _is_short_ack(text):
        question = next(
            (
                item
                for item in missing_questions(template, current, language)
                if item["id"] == target_field_id
            ),
            None,
        )
        if question:
            label = _field_label(fields_by_id(template, target_field_id), code)
            reply = f"{prefix}{_copy(code, 'clarify_field', label=label)} {question['question']}"
            question["asked_field"] = question["id"]
            return _finish(
                {
                    "language": language,
                    "intent": "clarification",
                    "text": reply.strip(),
                    "field_updates": [],
                    "values": current,
                    "validation_issues": issues,
                    "question": question,
                    "requires_review": False,
                    "submitted": False,
                },
                template,
                current,
                emotion_data,
            )

    if _looks_like_question(text):
        return _finish(
            {
                "language": language,
                "intent": "source_question",
                "text": f"{prefix}{_copy(code, 'source')}".strip(),
                "field_updates": [],
                "values": current,
                "validation_issues": issues,
                "question": None,
                "requires_review": False,
                "submitted": False,
            },
            template,
            current,
            emotion_data,
        )

    if _is_short_ack(text):
        reply = f"{prefix}{_copy(code, 'ready' if not issues else 'review')} {_copy(code, 'ready_prompt')}"
        return _finish(
            {
                "language": language,
                "intent": "clarification",
                "text": reply.strip(),
                "field_updates": [],
                "values": current,
                "validation_issues": issues,
                "question": None,
                "requires_review": True,
                "submitted": False,
            },
            template,
            current,
            emotion_data,
        )

    question = _next_question(template, current, language, history)
    reply = f"{prefix}{_copy(code, 'fallback')}"
    if question:
        reply += question["question"]
        question["asked_field"] = question["id"]
    else:
        reply += _copy(code, "ready") + " " + _copy(code, "ready_prompt")
    return _finish(
        {
            "language": language,
            "intent": "clarification",
            "text": reply.strip(),
            "field_updates": [],
            "values": current,
            "validation_issues": issues,
            "question": question,
            "requires_review": not bool(question),
            "submitted": False,
        },
        template,
        current,
        emotion_data,
    )


def fields_by_id(template: dict, field_id: str) -> dict:
    return next((field for field in template["fields"] if field["id"] == field_id), {"labels": {"en": field_id}})


def get_font_name(code: str = "en") -> str:
    if code in _FONT_NAMES:
        return _FONT_NAMES[code]

    telugu_fonts = [
        Path(r"C:\Windows\Fonts\LeelawUI.ttf"),
        Path(r"C:\Windows\Fonts\LeelaUIb.ttf"),
        Path(r"C:\Windows\Fonts\Nirmala.ttc"),
    ]
    hindi_fonts = [
        Path(r"C:\Windows\Fonts\Nirmala.ttc"),
        Path(r"C:\Windows\Fonts\LeelawUI.ttf"),
        Path(r"C:\Windows\Fonts\arial.ttf"),
    ]
    candidates = telugu_fonts if code == "te" else hindi_fonts
    font_name = f"FormEaseFont{code}"

    for path in candidates:
        if not path.exists():
            continue
        try:
            if path.suffix.lower() == ".ttc":
                pdfmetrics.registerFont(TTFont(font_name, str(path), subfontIndex=0))
            else:
                pdfmetrics.registerFont(TTFont(font_name, str(path)))
            _FONT_NAMES[code] = font_name
            return font_name
        except Exception:
            continue
    return "Helvetica"


def make_pdf(template: dict, values: dict[str, str], language: str) -> bytes:
    code = language_code(language)
    font = get_font_name(code)
    buffer = io.BytesIO()
    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
    )
    title_style = ParagraphStyle("Title", fontName=font, fontSize=18, leading=23, spaceAfter=8)
    normal_style = ParagraphStyle("Body", fontName=font, fontSize=10, leading=14, wordWrap="CJK")
    small_style = ParagraphStyle("Small", fontName=font, fontSize=8, leading=11, textColor=colors.HexColor("#555555"), wordWrap="CJK")

    title = template["title"].get(code, template["title"]["en"])
    story = [
        Paragraph("FormEase AI — Filled Form Draft", title_style),
        Paragraph(escape(title), normal_style),
        Spacer(1, 4 * mm),
        Paragraph(
            "This is a draft created from information you provided. It is not an official government form. Verify every field and submit through the official portal.",
            small_style,
        ),
    ]
    if template.get("source_url"):
        story.append(Paragraph(f"Official source: {escape(template['source_url'])}", small_style))
    if template.get("is_generic"):
        story.append(
            Paragraph(
                "This form was detected from an uploaded photo. Field detection may be incomplete; verify every detected field.",
                small_style,
            )
        )
    story.append(Spacer(1, 6 * mm))

    rows = []
    for field in template["fields"]:
        label = field["labels"].get(code, field["labels"]["en"])
        value = values.get(field["id"]) or "Not provided"
        rows.append(
            [
                Paragraph(escape(label), normal_style),
                Paragraph(escape(str(value)), normal_style),
            ]
        )

    table = Table(rows, colWidths=[55 * mm, 119 * mm])
    table.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F8FAFC")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(table)
    story.append(Spacer(1, 6 * mm))
    story.append(Paragraph("Review before submission. Fees, rules and document requirements can change.", small_style))
    document.build(story)
    return buffer.getvalue()


def make_docket_pdf(result: dict, language: str, mode: str = "docket") -> bytes:
    code = language_code(language)
    font = get_font_name(code)
    buffer = io.BytesIO()
    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
    )
    title_style = ParagraphStyle("DocketTitle", fontName=font, fontSize=17, leading=22, spaceAfter=8)
    heading_style = ParagraphStyle("DocketHeading", fontName=font, fontSize=12, leading=16, spaceBefore=8, spaceAfter=4)
    normal_style = ParagraphStyle("DocketBody", fontName=font, fontSize=9.5, leading=13, wordWrap="CJK")
    small_style = ParagraphStyle("DocketSmall", fontName=font, fontSize=8, leading=11, textColor=colors.HexColor("#555555"), wordWrap="CJK")

    heading = "Counter-Mode Card" if mode == "counter" else "Rejection-Proof Docket"
    title = result.get("title", "FormEase AI")
    draft_id = result.get("draft_id", "")
    source_url = result.get("source_url", "")
    disclaimer = result.get("disclaimer", "Independent assistant draft. Verify at the official link before acting.")

    story = [
        Paragraph(escape(heading), title_style),
        Paragraph(escape(str(title)), normal_style),
        Paragraph(f"Draft ID: {escape(str(draft_id))}", small_style),
        Spacer(1, 3 * mm),
        Paragraph(escape(str(disclaimer)), small_style),
        Spacer(1, 5 * mm),
        Paragraph("Checks", heading_style),
    ]

    findings = result.get("findings", [])
    if findings:
        rows = []
        for item in findings:
            rows.append(
                [
                    Paragraph(escape(str(item.get("severity", "")).upper()), small_style),
                    Paragraph(escape(str(item.get("label", ""))), normal_style),
                    Paragraph(escape(str(item.get("message", ""))), normal_style),
                ]
            )
        table = Table(rows, colWidths=[18 * mm, 35 * mm, 121 * mm])
        table.setStyle(
            TableStyle(
                [
                    ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                    ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FFF7ED")),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 6),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                    ("TOPPADDING", (0, 0), (-1, -1), 5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        story.append(table)
    else:
        story.append(Paragraph("No obvious mismatch found in the supplied text.", normal_style))

    story.append(Paragraph("Action sheet", heading_style))
    for action in result.get("actions", []):
        story.append(Paragraph(f"• {escape(str(action))}", normal_style))

    if mode == "counter":
        story.append(Paragraph("Ask at the counter", heading_style))
        script = result.get("counter_script", "")
        story.append(Paragraph(escape(str(script)), normal_style))
        checklist = result.get("checklist", [])
        for item in checklist:
            story.append(Paragraph(f"☐ {escape(str(item))}", normal_style))

    story.append(Paragraph("Official source", heading_style))
    story.append(Paragraph(escape(str(source_url)), small_style))
    story.append(Spacer(1, 4 * mm))
    story.append(Paragraph("Not an official form. Do not submit this document as government-issued proof.", small_style))
    document.build(story)
    return buffer.getvalue()


def make_document_pdf(title: str, lines: list[str], language: str) -> bytes:
    code = language_code(language)
    font = get_font_name(code)
    buffer = io.BytesIO()
    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
    )
    title_style = ParagraphStyle("DocTitle", fontName=font, fontSize=17, leading=22, spaceAfter=8)
    normal_style = ParagraphStyle("DocBody", fontName=font, fontSize=10, leading=14, wordWrap="CJK")
    small_style = ParagraphStyle("DocSmall", fontName=font, fontSize=8, leading=11, textColor=colors.HexColor("#555555"), wordWrap="CJK")

    story = [
        Paragraph(escape(title or "FormEase AI document"), title_style),
        Paragraph(
            "Independent assistant draft. Verify current requirements on the official source before acting.",
            small_style,
        ),
        Spacer(1, 5 * mm),
    ]
    for line in lines:
        cleaned = str(line).strip()
        if cleaned:
            story.append(Paragraph(escape(cleaned), normal_style))
    document.build(story)
    return buffer.getvalue()
